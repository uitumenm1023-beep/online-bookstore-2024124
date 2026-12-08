import {describe, expect, it} from 'vitest';
import {d1, one} from '../helpers/d1';
import {setTimeout as sleep} from 'node:timers/promises';

// spec 003 on a real local Worker: real local Queue (producer + consumer), real D1, --test-scheduled cron.
const write = process.env.TEST_WRITE_URL!;
const readonly = process.env.TEST_BASE_URL!;
if (!write || !readonly) throw new Error('Run npm run test:integration (isolated local Workers).');

const key = (l: string) => `${l}-${crypto.randomUUID()}`;
async function buy(bookId: number, qty: number, k: string, failPublish = false) {
  const r = await fetch(`${write}/api/orders`, {method: 'POST', headers: {'Content-Type': 'application/json', ...(failPublish ? {'X-Test-Fail-Publish': '1'} : {})},
    body: JSON.stringify({customerId: 1, bookId, qty, requestKey: k})});
  expect(r.status).toBe(201);
  return (await r.json() as {orderId: number}).orderId;
}
const status = async (id: number, k: string | null, base = write) => {
  const r = await fetch(`${base}/api/orders/${id}/status`, {headers: k === null ? {} : {'X-Request-Key': k}});
  return {status: r.status, body: await r.json() as Record<string, unknown>};
};
async function waitFor(id: number, k: string, want: string, tries = 40) {
  let last = '';
  for (let i = 0; i < tries; i++) {
    last = String((await status(id, k)).body.status);
    if (last === want) return last;
    await sleep(250);
  }
  return last;
}
const eventRow = (orderId: number) => one<{id: number; pub: number; proc: number}>('write',
  `SELECT id, published_at IS NOT NULL AS pub, processed_at IS NOT NULL AS proc FROM order_events WHERE order_id = ${orderId}`);
/** AC-EVT-02 oracle for one book: projection = SUM(order_items) of processed events. */
function salesVsTruth(bookId: number) {
  return one<{projection: number; truth: number}>('write', `SELECT
    (SELECT COALESCE(SUM(qty_sold), 0) FROM sales_daily WHERE book_id = ${bookId}) AS projection,
    (SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi JOIN order_events e ON e.order_id = oi.order_id
       JOIN processed_events p ON p.event_id = e.id WHERE oi.book_id = ${bookId}) AS truth`);
}

describe('outbox → Queue → idempotent consumer', () => {
  it('AC-EVT-01: a purchase is published to the real local Queue and processed (status pending → processed)', async () => {
    const k = key('evt01');
    const orderId = await buy(4001, 2, k);
    expect(await waitFor(orderId, k, 'processed')).toBe('processed');
    expect(eventRow(orderId)).toMatchObject({pub: 1, proc: 1});
    expect(salesVsTruth(4001)).toEqual({projection: 2, truth: 2});
  }, 30000);

  it('AC-EVT-02: the same event delivered twice more changes processed state and sales_daily only once', async () => {
    const k = key('evt02');
    const orderId = await buy(4001, 1, k);
    expect(await waitFor(orderId, k, 'processed')).toBe('processed');
    const {id} = eventRow(orderId);
    const before = d1('write', 'SELECT day, book_id, qty_sold FROM sales_daily ORDER BY day, book_id');
    const processedAt = one('write', `SELECT processed_at FROM order_events WHERE id = ${id}`);
    for (let i = 0; i < 2; i++) {
      const r = await fetch(`${write}/api/test/deliver`, {method: 'POST', body: JSON.stringify({eventId: id})});
      expect(await r.json()).toEqual({result: 'duplicate'});
    }
    expect(d1('write', 'SELECT day, book_id, qty_sold FROM sales_daily ORDER BY day, book_id')).toEqual(before);
    expect(one('write', `SELECT processed_at FROM order_events WHERE id = ${id}`)).toEqual(processedAt);
    expect(one('write', `SELECT COUNT(*) AS n FROM processed_events WHERE event_id = ${id}`)).toEqual({n: 1});
    expect(salesVsTruth(4001)).toEqual({projection: 3, truth: 3});
  }, 30000);

  it('AC-EVT-03 + AC-EVT-04: a failed publish keeps the order (201, pending); the cron drain recovers it', async () => {
    const k = key('evt03');
    const orderId = await buy(4002, 1, k, true);
    expect((await status(orderId, k)).body).toEqual({orderId, status: 'pending'});
    expect(eventRow(orderId)).toMatchObject({pub: 0, proc: 0});
    await sleep(1500);
    expect((await status(orderId, k)).body.status).toBe('pending'); // nothing else sends it
    // The real scheduled() handler, triggered through wrangler dev --test-scheduled.
    const cron = await fetch(`${write}/__scheduled?cron=*/5+*+*+*+*`);
    expect(cron.status).toBe(200);
    expect(await waitFor(orderId, k, 'processed')).toBe('processed');
    expect(eventRow(orderId)).toMatchObject({pub: 1, proc: 1});
  }, 30000);

  it('AC-EVT-04: a drain with nothing pending changes nothing (manual drain endpoint = same code as cron)', async () => {
    const r1 = await fetch(`${write}/api/admin/outbox/drain`, {method: 'POST'});
    const first = await r1.json() as {remaining: number};
    expect(first.remaining).toBe(0);
    const before = d1('write', 'SELECT id, published_at FROM order_events ORDER BY id');
    expect(await (await fetch(`${write}/api/admin/outbox/drain`, {method: 'POST'})).json()).toEqual({pending: 0, published: 0, remaining: 0});
    expect(d1('write', 'SELECT id, published_at FROM order_events ORDER BY id')).toEqual(before);
  }, 30000);

  it('the manual drain is write-guarded: 403 WRITES_DISABLED on the read-only Worker', async () => {
    const r = await fetch(`${readonly}/api/admin/outbox/drain`, {method: 'POST'});
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({error: {code: 'WRITES_DISABLED', message: expect.any(String)}});
  });
});

describe('scoped order status (AC-EVT-05)', () => {
  it('wrong key, missing key, malformed key and unknown order all return the same 404', async () => {
    const k = key('evt05');
    const orderId = await buy(4003, 1, k);
    expect((await status(orderId, k)).status).toBe(200);
    const notFound = {status: 404, body: {error: {code: 'NOT_FOUND', message: 'Order not found.'}}};
    expect(await status(orderId, key('other'))).toEqual(notFound);
    expect(await status(orderId, null)).toEqual(notFound);
    expect(await status(orderId, 'x')).toEqual(notFound);
    expect(await status(987654, k)).toEqual(notFound);
  }, 30000);
});
