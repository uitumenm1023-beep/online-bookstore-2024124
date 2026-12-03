import {describe, expect, it} from 'vitest';
import {d1} from '../helpers/d1';

// NEGATIVE CONTROL — instructor-designed fault exercise (course Lab 2, Step 5).
// The same two-buyer trial is run against tests/concurrency/unsafe-worker.ts, a deliberately wrong
// read-then-write purchase, on two separate test databases:
//   nocheck: schema WITHOUT CHECK (stock >= 0)  → the test must be able to SEE overselling
//   check:   schema WITH the CHECK                → stock can't go negative, but partial writes may remain
// Purpose: prove the AC-ORDER-03 test has detection power, and separate the two mechanisms
// (CHECK prevents overselling; the atomic batch prevents partial writes).
const unsafe = process.env.TEST_UNSAFE_URL;
if (!unsafe) throw new Error('Run npm run test:integration (isolated local Workers).');

const TRIALS = 20;
const post = (variant: string, body: object) => fetch(`${unsafe}/unsafe/${variant}`, {method: 'POST',
  headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}).then(r => r.status);

async function runTrials(variant: 'nocheck' | 'check') {
  const statuses: number[][] = [];
  for (let t = 1; t <= TRIALS; t++) {
    statuses.push(await Promise.all([
      post(variant, {customerId: 1, bookId: t, qty: 1, requestKey: `neg-${variant}-${t}-a`}),
      post(variant, {customerId: 2, bookId: t, qty: 1, requestKey: `neg-${variant}-${t}-b`}),
    ]));
  }
  const books = d1<{id: number; stock: number}>(variant, `SELECT id, stock FROM books WHERE id BETWEEN 1 AND ${TRIALS} ORDER BY id`);
  const orders = d1<{t: number; n: number}>(variant,
    `SELECT CAST(substr(request_key, ${`neg-${variant}-`.length + 1}, instr(substr(request_key, ${`neg-${variant}-`.length + 1}), '-') - 1) AS INTEGER) AS t,
            COUNT(*) AS n FROM orders GROUP BY t ORDER BY t`);
  const ordersByTrial = new Map(orders.map(o => [o.t, o.n]));
  return Array.from({length: TRIALS}, (_, i) => ({
    trial: i + 1, statuses: statuses[i].join(','), stock: books[i].stock, orders: ordersByTrial.get(i + 1) ?? 0,
  }));
}

describe('negative control (test-only unsafe purchase)', () => {
  it('WITHOUT the CHECK: the unsafe read-then-write oversells, and the test detects it', async () => {
    const rows = await runTrials('nocheck');
    const oversold = rows.filter(r => r.stock < 0 || r.orders > 1).length;
    console.log('\nNEGATIVE CONTROL 1 — unsafe read-then-write, schema WITHOUT CHECK (stock >= 0):');
    console.table(rows);
    console.log(`RESULT: oversold in ${oversold}/${TRIALS} trials (stock < 0 or 2 orders for 1 copy)`);
    expect(oversold).toBeGreaterThan(0); // detection power: the test CAN see the bug
  }, 120000);

  it('WITH the CHECK: stock never goes negative, but the losing buyer can leave an orphan order', async () => {
    const rows = await runTrials('check');
    const negative = rows.filter(r => r.stock < 0).length;
    const orphanTrials = rows.filter(r => r.orders > 1).length;
    console.log('\nNEGATIVE CONTROL 2 — same unsafe read-then-write, schema WITH CHECK (stock >= 0):');
    console.table(rows);
    console.log(`RESULT: negative stock in ${negative}/${TRIALS} trials; trials with an orphan order (2 orders, 1 copy sold): ${orphanTrials}/${TRIALS}`);
    expect(negative).toBe(0); // the CHECK constraint alone prevents overselling
  }, 120000);
});
