import {expect, it} from 'vitest';
import {d1} from '../helpers/d1';

// AC-ORDER-03: 20 independent trials. Each trial uses a FRESH fixture book with stock 1
// (books 1001-1020 in tests/fixtures/lab2-fixtures.sql), two customers, two unique request keys,
// two purchases sent at the same time with Promise.all, then direct D1 checks.
const write = process.env.TEST_WRITE_URL;
if (!write) throw new Error('Run npm run test:integration (isolated local Workers).');

const TRIALS = 20;
const post = (body: object) => fetch(`${write}/api/orders`, {method: 'POST',
  headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)})
  .then(async r => ({status: r.status, code: r.ok ? null : (await r.json() as {error: {code: string}}).error.code}));

it(`AC-ORDER-03: two concurrent buyers of the last copy → exactly one 201 and one 409 (${TRIALS} trials)`, async () => {
  const trials: {trial: number; bookId: number; statuses: number[]; codes: (string | null)[]}[] = [];
  for (let t = 1; t <= TRIALS; t++) {
    const bookId = 1000 + t;
    const a = {customerId: 1, bookId, qty: 1, requestKey: `conc-${t}-a-${crypto.randomUUID()}`};
    const b = {customerId: 2, bookId, qty: 1, requestKey: `conc-${t}-b-${crypto.randomUUID()}`};
    const results = await Promise.all([post(a), post(b)]);
    trials.push({trial: t, bookId, statuses: results.map(r => r.status), codes: results.map(r => r.code)});
  }

  // One query for all trials: stock, orders, items and events per fixture book.
  const rows = d1<{book_id: number; stock: number; orders: number; items: number; events: number}>('write', `
    SELECT b.id AS book_id, b.stock,
      (SELECT COUNT(*) FROM order_items oi WHERE oi.book_id = b.id) AS items,
      (SELECT COUNT(DISTINCT oi.order_id) FROM order_items oi WHERE oi.book_id = b.id) AS orders,
      (SELECT COUNT(*) FROM order_events e JOIN order_items oi ON oi.order_id = e.order_id WHERE oi.book_id = b.id) AS events
    FROM books b WHERE b.id BETWEEN 1001 AND ${1000 + TRIALS} ORDER BY b.id`);
  const orphans = d1<{n: number}>('write', "SELECT COUNT(*) AS n FROM orders o WHERE o.request_key LIKE 'conc-%' AND NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id = o.id)")[0].n;

  console.log('\nAC-ORDER-03 concurrency trials (safe implementation):');
  console.table(trials.map((t, i) => ({trial: t.trial, book: t.bookId, statuses: t.statuses.join(','), codes: t.codes.filter(Boolean).join(','),
    stock: rows[i].stock, orders: rows[i].orders, items: rows[i].items, events: rows[i].events})));
  const passed = trials.filter((t, i) => [...t.statuses].sort().join() === '201,409' && t.codes.includes('INSUFFICIENT_STOCK') &&
    rows[i].stock === 0 && rows[i].orders === 1 && rows[i].items === 1 && rows[i].events === 1).length;
  console.log(`RESULT: ${passed}/${TRIALS} trials correct (one 201 + one 409, stock 0, 1 order, 1 item, 1 event); orphan orders: ${orphans}`);

  expect(rows).toHaveLength(TRIALS);
  expect(orphans).toBe(0);
  expect(passed).toBe(TRIALS);
}, 120000);
