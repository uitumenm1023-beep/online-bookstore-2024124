// Recoverable transactional outbox + idempotent Queue consumer (spec 003, FR-EVT-01..05).
//
//   purchase batch commits order + item + order_events row   (Lab 2, one transaction)
//   publish:  queue.send({eventId}) → then mark published_at  (a failed send leaves it NULL)
//   drain:    cron scheduled() re-sends every published_at IS NULL row (bounded batch)
//   consume:  inbox pattern — processed_events PK + sales_daily + processed_at in ONE batch
//
// A crash after send and before marking can publish twice; that is allowed (at-least-once),
// because the consumer applies the effect at most once.
import type {Db} from '../db';

export interface Producer { send(body: unknown): Promise<unknown> }
export type EventMessage = {eventId: number};
export const DRAIN_LIMIT = 50;

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

/** Validates a Queue message body. Only {eventId: positive integer} is accepted. */
export function parseEventMessage(body: unknown): number | null {
  const id = (body as Partial<EventMessage> | null)?.eventId;
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** Sends one committed outbox event. Returns false (never throws) when the send fails. */
export async function publishEvent(db: Db, queue: Producer | undefined, eventId: number): Promise<boolean> {
  if (!queue) return false;
  try {
    await queue.send({eventId} satisfies EventMessage);
  } catch {
    return false; // stays unpublished; the scheduled drain retries it (AC-EVT-03/04)
  }
  await db.prepare(`UPDATE order_events SET published_at = ${NOW} WHERE id = ? AND published_at IS NULL`)
    .bind(eventId).run();
  return true;
}

/** Called after the purchase batch committed. A publish failure never turns a committed purchase into an error. */
export async function publishOrderEvents(db: Db, queue: Producer | undefined, orderId: number): Promise<void> {
  try {
    const {results} = await db.prepare('SELECT id FROM order_events WHERE order_id = ? AND published_at IS NULL ORDER BY id')
      .bind(orderId).all<{id: number}>();
    for (const e of results) await publishEvent(db, queue, e.id);
  } catch (err) {
    console.error('publish after commit failed', err instanceof Error ? err.name : 'unknown');
  }
}

/** Scheduled drain: re-sends unpublished events, oldest first. Nothing pending → no writes. */
export async function drainOutbox(db: Db, queue: Producer | undefined, limit = DRAIN_LIMIT) {
  const {results} = await db.prepare('SELECT id FROM order_events WHERE published_at IS NULL ORDER BY id LIMIT ?')
    .bind(limit).all<{id: number}>();
  let published = 0;
  for (const e of results) if (await publishEvent(db, queue, e.id)) published++;
  const left = await db.prepare('SELECT COUNT(*) AS n FROM order_events WHERE published_at IS NULL').first<{n: number}>();
  return {pending: results.length, published, remaining: left?.n ?? 0};
}

export type ConsumeResult = 'processed' | 'duplicate' | 'missing';

/**
 * Inbox pattern (AC-EVT-02). One batch = one transaction:
 *   1. INSERT processed_events(event_id)   — PK: a duplicate delivery fails here …
 *   2. add the order's quantities to sales_daily
 *   3. set order_events.processed_at
 * … and the failure rolls back 2 and 3, so the aggregate is changed only once.
 * If the batch throws, a parameterized read decides: already processed → duplicate (ack);
 * otherwise a real failure → rethrow so the platform retries.
 */
export async function consumeEvent(db: Db, eventId: number): Promise<ConsumeResult> {
  const exists = await db.prepare('SELECT 1 AS ok FROM order_events WHERE id = ?').bind(eventId).first();
  if (!exists) return 'missing'; // permanently invalid reference: ack and log, never retry forever
  try {
    await db.batch([
      db.prepare('INSERT INTO processed_events (event_id) VALUES (?)').bind(eventId),
      db.prepare(
        `INSERT INTO sales_daily (day, book_id, qty_sold)
         SELECT date(o.created_at), oi.book_id, oi.quantity
         FROM order_events e
         JOIN orders o       ON o.id = e.order_id
         JOIN order_items oi ON oi.order_id = o.id
         WHERE e.id = ?
         ON CONFLICT (day, book_id) DO UPDATE SET qty_sold = qty_sold + excluded.qty_sold`,
      ).bind(eventId),
      db.prepare(`UPDATE order_events SET processed_at = ${NOW} WHERE id = ? AND processed_at IS NULL`).bind(eventId),
    ]);
    return 'processed';
  } catch (err) {
    const done = await db.prepare('SELECT 1 AS ok FROM processed_events WHERE event_id = ?').bind(eventId).first();
    if (done) return 'duplicate';
    throw err;
  }
}

/** The Queue consumer. Acks processed, duplicate and permanently invalid messages; retries real failures. */
export async function handleBatch(db: Db, batch: {messages: readonly {body: unknown; ack(): void; retry(o?: {delaySeconds?: number}): void}[]}) {
  for (const msg of batch.messages) {
    const eventId = parseEventMessage(msg.body);
    if (eventId === null) { console.warn('queue: invalid message body, acked'); msg.ack(); continue; }
    try {
      const result = await consumeEvent(db, eventId);
      if (result === 'missing') console.warn('queue: unknown event id, acked');
      msg.ack();
    } catch {
      msg.retry({delaySeconds: 5}); // after max_retries (wrangler.jsonc) the platform stops retrying
    }
  }
}
