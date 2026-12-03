// TEST-ONLY — instructor-designed fault exercise (course Lab 2, Step 5 negative control).
// This purchase is deliberately WRONG: it reads stock, awaits, then writes with separate statements
// (no batch, no transaction). It exists only to prove that the concurrency test can detect overselling.
// It is started only by scripts/test-integration.mjs and must never be imported by src/.

interface Stmt { bind(...v: unknown[]): Stmt; first<T = unknown>(): Promise<T | null>; run(): Promise<unknown> }
interface Db { prepare(q: string): Stmt }
type Env = {DB_NOCHECK: Db; DB_CHECK: Db};
type Purchase = {customerId: number; bookId: number; qty: number; requestKey: string};

// Simulated latency between the read and the write (like a slow network hop to a remote DB).
// It widens the race window so the fault shows up reliably in a local test.
const LATENCY_MS = 25;

async function unsafePurchase(db: Db, p: Purchase): Promise<number> {
  const row = await db.prepare('SELECT stock FROM books WHERE id = ?').bind(p.bookId).first<{stock: number}>();
  if (!row || row.stock < p.qty) return 409;                         // check …
  await new Promise(r => setTimeout(r, LATENCY_MS));
  await db.prepare('INSERT INTO orders (customer_id, request_key) VALUES (?, ?)')
    .bind(p.customerId, p.requestKey).run();                          // … then act, in separate statements
  await db.prepare('UPDATE books SET stock = stock - ? WHERE id = ?').bind(p.qty, p.bookId).run();
  return 201;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (path === '/health') return Response.json({ok: true});
    const db = path === '/unsafe/nocheck' ? env.DB_NOCHECK : path === '/unsafe/check' ? env.DB_CHECK : null;
    if (!db || request.method !== 'POST') return new Response('not found', {status: 404});
    try {
      return new Response(null, {status: await unsafePurchase(db, await request.json() as Purchase)});
    } catch {
      return new Response(null, {status: 500}); // e.g. the CHECK constraint rejected the UPDATE
    }
  },
};
