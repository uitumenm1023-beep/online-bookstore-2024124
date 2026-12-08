import {describe, expect, it} from 'vitest';
import {d1, one} from '../helpers/d1';

// Real local Worker with WRITES_ENABLED=true and an isolated D1 seeded with tests/fixtures/lab2-fixtures.sql.
const write = process.env.TEST_WRITE_URL;
const readonly = process.env.TEST_BASE_URL;
if (!write || !readonly) throw new Error('Run npm run test:integration (isolated local Workers).');

type Body = {customerId?: unknown; bookId?: unknown; qty?: unknown; requestKey?: unknown};
async function post(base: string, body: Body | string) {
  const r = await fetch(`${base}/api/orders`, {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: typeof body === 'string' ? body : JSON.stringify(body)});
  return {status: r.status, body: await r.json() as Record<string, any>};
}
const key = (label: string) => `${label}-${crypto.randomUUID()}`;
const stock = (target: 'write' | 'readonly', id: number) => one<{stock: number}>(target, `SELECT stock FROM books WHERE id = ${id}`).stock;
/** Orders, items and events that belong to these request keys. */
function rowsFor(keys: string[], target: 'write' | 'readonly' = 'write') {
  const list = keys.map(k => `'${k}'`).join(',');
  return one<{orders: number; items: number; events: number}>(target,
    `SELECT (SELECT COUNT(*) FROM orders WHERE request_key IN (${list})) AS orders,
            (SELECT COUNT(*) FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.request_key IN (${list})) AS items,
            (SELECT COUNT(*) FROM order_events e JOIN orders o ON o.id = e.order_id WHERE o.request_key IN (${list})) AS events`);
}
const expectEnvelope = (body: Record<string, any>, code: string) => {
  expect(body).toEqual({error: {code, message: expect.any(String)}});
  expect(JSON.stringify(body)).not.toMatch(/SQLITE|constraint|D1_|SELECT|INSERT/i); // AC-ORDER-09: no DB internals
};

describe('purchase API', () => {
  it('AC-ORDER-01 + AC-ORDER-05: stock 5, buy 1 → 201 receipt, stock 4, one order, one item, one outbox event', async () => {
    const k = key('order01');
    const r = await post(write, {customerId: 1, bookId: 2001, qty: 1, requestKey: k});
    expect(r.status).toBe(201);
    expect(r.body).toEqual({orderId: expect.any(Number), bookId: 2001, qty: 1, unitPriceCents: 1500, totalCents: 1500});
    expect(stock('write', 2001)).toBe(4);
    expect(rowsFor([k])).toEqual({orders: 1, items: 1, events: 1});
    // Lab 2 asserted published_at IS NULL here. Spec 003 (FR-EVT-01) now publishes right after the commit,
    // so publication is asserted in tests/integration/events.test.ts instead; the outbox row itself is unchanged.
    expect(one('write', `SELECT e.event_type FROM order_events e JOIN orders o ON o.id = e.order_id WHERE o.request_key = '${k}'`))
      .toEqual({event_type: 'order.created'});
  }, 30000);

  it('AC-ORDER-02 + AC-ORDER-06: stock 0 → 409 INSUFFICIENT_STOCK and no rows', async () => {
    const k = key('order02');
    const r = await post(write, {customerId: 1, bookId: 2002, qty: 1, requestKey: k});
    expect(r.status).toBe(409);
    expectEnvelope(r.body, 'INSUFFICIENT_STOCK');
    expect(stock('write', 2002)).toBe(0);
    expect(rowsFor([k])).toEqual({orders: 0, items: 0, events: 0});
  }, 30000);

  it('AC-ORDER-06: buying more than the stock rolls back everything (stock 2, qty 3)', async () => {
    const k = key('order06');
    const r = await post(write, {customerId: 2, bookId: 2006, qty: 3, requestKey: k});
    expect(r.status).toBe(409);
    expectEnvelope(r.body, 'INSUFFICIENT_STOCK');
    expect(r.body.error.message).toBe('Only 2 copies available.');
    expect(stock('write', 2006)).toBe(2);
    expect(rowsFor([k])).toEqual({orders: 0, items: 0, events: 0});
  }, 30000);

  it('AC-ORDER-04: same key + same payload → same stored receipt, one order; changed payload → IDEMPOTENCY_CONFLICT', async () => {
    const k = key('order04');
    const p = {customerId: 1, bookId: 2003, qty: 2, requestKey: k};
    const first = await post(write, p);
    const again = await post(write, p);
    expect(first.status).toBe(201);
    expect(again.status).toBe(200);
    expect(again.body).toEqual(first.body);
    const changed = await post(write, {...p, qty: 1});
    expect(changed.status).toBe(409);
    expectEnvelope(changed.body, 'IDEMPOTENCY_CONFLICT');
    const otherCustomer = await post(write, {...p, customerId: 2});
    expectEnvelope(otherCustomer.body, 'IDEMPOTENCY_CONFLICT');
    expect(stock('write', 2003)).toBe(3); // decreased once only
    expect(rowsFor([k])).toEqual({orders: 1, items: 1, events: 1});
  }, 30000);

  it('AC-ORDER-04: replay returns the purchase-time price even after the catalog price changes', async () => {
    const k = key('order04price');
    const first = await post(write, {customerId: 1, bookId: 2005, qty: 1, requestKey: k});
    expect(first.status).toBe(201);
    d1('write', 'UPDATE books SET price_cents = 9999 WHERE id = 2005');
    const again = await post(write, {customerId: 1, bookId: 2005, qty: 1, requestKey: k});
    expect(again.status).toBe(200);
    expect(again.body.unitPriceCents).toBe(1500);
  }, 30000);

  it('AC-ORDER-04: the same key sent twice at the same time creates one order (UNIQUE request_key race)', async () => {
    const k = key('order04race');
    const p = {customerId: 1, bookId: 2008, qty: 1, requestKey: k};
    const results = await Promise.all([post(write, p), post(write, p)]);
    expect(results.map(r => r.status).sort()).toEqual([200, 201]);
    expect(results[0].body).toEqual(results[1].body);
    expect(stock('write', 2008)).toBe(4);
    expect(rowsFor([k])).toEqual({orders: 1, items: 1, events: 1});
  }, 30000);

  it('AC-ORDER-07: invalid quantity, customer or book is rejected without mutation', async () => {
    const keys: string[] = [];
    const k = (l: string) => { const v = key(l); keys.push(v); return v; };
    const cases: [Body | string, number, string][] = [
      [{customerId: 1, bookId: 2004, qty: 0, requestKey: k('q0')}, 400, 'INVALID_INPUT'],
      [{customerId: 1, bookId: 2004, qty: -1, requestKey: k('qneg')}, 400, 'INVALID_INPUT'],
      [{customerId: 1, bookId: 2004, qty: 1.5, requestKey: k('qfrac')}, 400, 'INVALID_INPUT'],
      [{customerId: 1, bookId: 2004, qty: 11, requestKey: k('qbig')}, 400, 'INVALID_INPUT'],
      [{customerId: 1, bookId: 2004, qty: '1', requestKey: k('qstr')}, 400, 'INVALID_INPUT'],
      [{customerId: 1, bookId: 2004, qty: 1, requestKey: 'short'}, 400, 'INVALID_INPUT'],
      [{customerId: 1, bookId: 2004, qty: 1}, 400, 'INVALID_INPUT'],
      ['not json', 400, 'INVALID_INPUT'],
      [{customerId: 999, bookId: 2004, qty: 1, requestKey: k('nocust')}, 404, 'CUSTOMER_NOT_FOUND'],
      [{customerId: 1, bookId: 99999, qty: 1, requestKey: k('nobook')}, 404, 'BOOK_NOT_FOUND'],
    ];
    for (const [body, status, code] of cases) {
      const r = await post(write, body);
      expect(r.status, JSON.stringify(body)).toBe(status);
      expectEnvelope(r.body, code);
    }
    expect(stock('write', 2004)).toBe(5);
    expect(rowsFor(keys)).toEqual({orders: 0, items: 0, events: 0});
  }, 60000);

  it('AC-ORDER-08: writes disabled → 403 WRITES_DISABLED, no rows, stock unchanged', async () => {
    const k = key('order08');
    const before = stock('readonly', 1);
    const r = await post(readonly, {customerId: 1, bookId: 1, qty: 1, requestKey: k});
    expect(r.status).toBe(403);
    expectEnvelope(r.body, 'WRITES_DISABLED');
    expect(stock('readonly', 1)).toBe(before);
    expect(rowsFor([k], 'readonly')).toEqual({orders: 0, items: 0, events: 0});
  }, 30000);

  it('AC-ORDER-09: stock conflict and key conflict return distinct codes with the same 409 status', async () => {
    const soldOut = await post(write, {customerId: 1, bookId: 2002, qty: 1, requestKey: key('o09a')});
    const k = key('o09b');
    await post(write, {customerId: 1, bookId: 2007, qty: 1, requestKey: k});
    const conflict = await post(write, {customerId: 1, bookId: 2007, qty: 2, requestKey: k});
    expect([soldOut.status, conflict.status]).toEqual([409, 409]);
    expect(soldOut.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(conflict.body.error.code).toBe('IDEMPOTENCY_CONFLICT');
  }, 30000);
});
