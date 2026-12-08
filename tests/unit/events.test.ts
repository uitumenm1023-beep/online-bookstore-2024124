import {describe, expect, it} from 'vitest';
import {consumeEvent, drainOutbox, handleBatch, parseEventMessage, publishEvent, publishOrderEvents, type Producer} from '../../src/services/events';
import {placeOrder, testDb, type SqliteD1} from '../helpers/sqlite-d1';

// spec 003 — outbox publication and idempotent consumer, on the real migrations (node:sqlite).
class FakeQueue implements Producer {
  sent: unknown[] = [];
  failures = 0; // how many next sends fail
  async send(body: unknown) {
    if (this.failures > 0) { this.failures--; throw new Error('queue unavailable'); }
    this.sent.push(structuredClone(body));
  }
}
const unpublished = (db: SqliteD1) => db.one<{n: number}>('SELECT COUNT(*) AS n FROM order_events WHERE published_at IS NULL').n;
/** AC-EVT-02 oracle: the projection must equal the authoritative order_items, grouped by day and book. */
function salesMatchesOrders(db: SqliteD1) {
  const truth = db.rows(`SELECT date(o.created_at) AS day, oi.book_id, SUM(oi.quantity) AS qty
    FROM orders o JOIN order_items oi ON oi.order_id = o.id
    JOIN processed_events p ON p.event_id = (SELECT id FROM order_events WHERE order_id = o.id)
    GROUP BY 1, 2 ORDER BY 1, 2`);
  const projection = db.rows('SELECT day, book_id, qty_sold AS qty FROM sales_daily ORDER BY day, book_id');
  return {truth, projection};
}

describe('message parsing', () => {
  it('accepts only {eventId: positive integer}', () => {
    expect(parseEventMessage({eventId: 5})).toBe(5);
    for (const bad of [null, {}, {eventId: '5'}, {eventId: 0}, {eventId: -1}, {eventId: 1.5}, 'x']) expect(parseEventMessage(bad)).toBeNull();
  });
});

describe('publication (AC-EVT-01, AC-EVT-03, AC-EVT-04)', () => {
  it('AC-EVT-01: a committed event is sent with its stable event ID and then marked published', async () => {
    const db = testDb(); const q = new FakeQueue();
    const {orderId, eventId} = await placeOrder(db, 1, 1);
    await publishOrderEvents(db, q, orderId);
    expect(q.sent).toEqual([{eventId}]);
    expect(unpublished(db)).toBe(0);
  });

  it('AC-EVT-03: a failed send keeps the committed order and leaves the event unpublished (no throw)', async () => {
    const db = testDb(); const q = new FakeQueue(); q.failures = 1;
    const {orderId} = await placeOrder(db, 1, 1);
    await expect(publishOrderEvents(db, q, orderId)).resolves.toBeUndefined();
    expect(q.sent).toEqual([]);
    expect(db.one('SELECT COUNT(*) AS n FROM orders').n).toBe(1);
    expect(unpublished(db)).toBe(1);
  });

  it('AC-EVT-04: the drain re-sends unpublished events oldest first; a second run with nothing pending changes nothing', async () => {
    const db = testDb(); const q = new FakeQueue(); q.failures = 2;
    const a = await placeOrder(db, 1, 1); const b = await placeOrder(db, 4, 2);
    await publishOrderEvents(db, q, a.orderId); await publishOrderEvents(db, q, b.orderId);
    expect(unpublished(db)).toBe(2);
    expect(await drainOutbox(db, q)).toEqual({pending: 2, published: 2, remaining: 0});
    expect(q.sent).toEqual([{eventId: a.eventId}, {eventId: b.eventId}]);
    const before = db.rows('SELECT id, published_at FROM order_events ORDER BY id');
    expect(await drainOutbox(db, q)).toEqual({pending: 0, published: 0, remaining: 0});
    expect(q.sent).toHaveLength(2);
    expect(db.rows('SELECT id, published_at FROM order_events ORDER BY id')).toEqual(before);
  });

  it('AC-EVT-04: when the queue is still down the drain reports the event as remaining and keeps it', async () => {
    const db = testDb(); const q = new FakeQueue(); q.failures = 5;
    await placeOrder(db, 1, 1);
    expect(await drainOutbox(db, q)).toEqual({pending: 1, published: 0, remaining: 1});
    expect(await drainOutbox(db, undefined)).toEqual({pending: 1, published: 0, remaining: 1});
  });

  it('publishEvent never marks an event that was not sent', async () => {
    const db = testDb(); const {eventId} = await placeOrder(db, 1, 1);
    const q = new FakeQueue(); q.failures = 1;
    expect(await publishEvent(db, q, eventId)).toBe(false);
    expect(unpublished(db)).toBe(1);
  });
});

describe('consumer (AC-EVT-02, AC-EVT-03)', () => {
  it('AC-EVT-02: the same event delivered twice changes processed state and sales_daily only once', async () => {
    const db = testDb();
    const {eventId} = await placeOrder(db, 9, 3);
    expect(await consumeEvent(db, eventId)).toBe('processed');
    const after1 = db.rows('SELECT * FROM sales_daily');
    const processedAt = db.one(`SELECT processed_at FROM order_events WHERE id = ${eventId}`);
    expect(await consumeEvent(db, eventId)).toBe('duplicate');
    expect(db.rows('SELECT * FROM sales_daily')).toEqual(after1);
    expect(db.one(`SELECT processed_at FROM order_events WHERE id = ${eventId}`)).toEqual(processedAt);
    expect(db.one('SELECT COUNT(*) AS n FROM processed_events').n).toBe(1);
    expect(after1).toEqual([{day: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), book_id: 9, qty_sold: 3}]);
  });

  it('AC-EVT-02: many orders, every event delivered twice in shuffled order → aggregate = SUM(order_items)', async () => {
    const db = testDb();
    const events = [];
    for (const [book, qty] of [[1, 1], [9, 2], [1, 2], [4, 1], [9, 1]]) events.push((await placeOrder(db, book, qty)).eventId);
    const deliveries = [...events, ...events].sort((x, y) => (x * 7919 + y) % 5 - 2); // deterministic shuffle
    for (const id of deliveries) await consumeEvent(db, id);
    const {truth, projection} = salesMatchesOrders(db);
    expect(projection).toEqual(truth);
    expect(projection.map(r => [r.book_id, r.qty])).toEqual([[1, 3], [4, 1], [9, 3]]);
  });

  it('AC-EVT-03: a consumer failure leaves nothing half-done, and the retry processes the event once', async () => {
    const db = testDb();
    const {eventId} = await placeOrder(db, 1, 2);
    db.failNextBatch = true;
    await expect(consumeEvent(db, eventId)).rejects.toThrow();
    expect(db.rows('SELECT * FROM sales_daily')).toEqual([]);
    expect(db.one('SELECT COUNT(*) AS n FROM processed_events').n).toBe(0);
    expect(await consumeEvent(db, eventId)).toBe('processed');
    expect(db.rows('SELECT book_id, qty_sold FROM sales_daily')).toEqual([{book_id: 1, qty_sold: 2}]);
  });

  it('an unknown event id is reported as missing (acked, never retried forever)', async () => {
    expect(await consumeEvent(testDb(), 424242)).toBe('missing');
  });

  it('handleBatch: acks processed, duplicate and invalid messages; retries a real failure', async () => {
    const db = testDb();
    const a = await placeOrder(db, 1, 1); const b = await placeOrder(db, 4, 1);
    const log: string[] = [];
    const msg = (body: unknown, name: string) => ({body, ack: () => log.push(`ack ${name}`), retry: () => log.push(`retry ${name}`)});
    await handleBatch(db, {messages: [msg({eventId: a.eventId}, 'a'), msg({eventId: a.eventId}, 'a-dup'), msg({nope: 1}, 'bad'), msg({eventId: 999}, 'missing')]});
    expect(log).toEqual(['ack a', 'ack a-dup', 'ack bad', 'ack missing']);
    db.failNextBatch = true;
    log.length = 0;
    await handleBatch(db, {messages: [msg({eventId: b.eventId}, 'b')]});
    expect(log).toEqual(['retry b']);
    await handleBatch(db, {messages: [msg({eventId: b.eventId}, 'b')]});
    expect(log).toEqual(['retry b', 'ack b']);
    expect(salesMatchesOrders(db).projection).toEqual(salesMatchesOrders(db).truth);
  });

  it('sales_daily is a rebuildable projection: rebuilding from order_items gives the same rows', async () => {
    const db = testDb();
    for (const [book, qty] of [[1, 1], [1, 2], [9, 1]]) await consumeEvent(db, (await placeOrder(db, book, qty)).eventId);
    const rebuilt = db.rows(`SELECT date(o.created_at) AS day, oi.book_id, SUM(oi.quantity) AS qty_sold
      FROM orders o JOIN order_items oi ON oi.order_id = o.id GROUP BY 1, 2 ORDER BY 1, 2`);
    expect(db.rows('SELECT day, book_id, qty_sold FROM sales_daily ORDER BY day, book_id')).toEqual(rebuilt);
  });
});
