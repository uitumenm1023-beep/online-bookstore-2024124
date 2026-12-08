// Atomic purchase (spec 002-purchase, FR-ORDER-01..08). Follows the course Appendix A pattern.
import {apiError} from '../http';

interface Stmt {
  bind(...values: unknown[]): Stmt;
  first<T = unknown>(): Promise<T | null>;
}
interface Db {
  prepare(query: string): Stmt;
  batch(statements: Stmt[]): Promise<unknown[]>;
}

export const MAX_QTY = 10;
const REQUEST_KEY = /^[A-Za-z0-9_-]{8,64}$/;

export type Purchase = {customerId: number; bookId: number; qty: number; requestKey: string};
export type Receipt = {orderId: number; bookId: number; qty: number; unitPriceCents: number; totalCents: number};

const isPositiveInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;

/** FR-ORDER-03: validate before any write. Returns an error message or the purchase. */
export function parsePurchase(body: unknown): {ok: true; value: Purchase} | {ok: false; message: string} {
  const b = body as Partial<Purchase> | null;
  if (!b || typeof b !== 'object' || Array.isArray(b)) return {ok: false, message: 'Body must be a JSON object.'};
  if (!isPositiveInt(b.customerId)) return {ok: false, message: 'customerId must be a positive integer.'};
  if (!isPositiveInt(b.bookId)) return {ok: false, message: 'bookId must be a positive integer.'};
  if (!isPositiveInt(b.qty) || b.qty > MAX_QTY) return {ok: false, message: `qty must be an integer from 1 to ${MAX_QTY}.`};
  if (typeof b.requestKey !== 'string' || !REQUEST_KEY.test(b.requestKey)) {
    return {ok: false, message: 'requestKey must be 8-64 letters, digits, "-" or "_".'};
  }
  return {ok: true, value: {customerId: b.customerId, bookId: b.bookId, qty: b.qty, requestKey: b.requestKey}};
}

type StoredOrder = {orderId: number; customerId: number; bookId: number; qty: number; unitPriceCents: number};

/** Reads the stored order + item for a request key (purchase-time values, never recalculated). */
async function findOrderByRequestKey(db: Db, requestKey: string) {
  return db.prepare(
    `SELECT o.id AS orderId, o.customer_id AS customerId, oi.book_id AS bookId,
            oi.quantity AS qty, oi.unit_price_cents AS unitPriceCents
     FROM orders o JOIN order_items oi ON oi.order_id = o.id
     WHERE o.request_key = ?`,
  ).bind(requestKey).first<StoredOrder>();
}

const receiptOf = (o: StoredOrder): Receipt => ({
  orderId: o.orderId, bookId: o.bookId, qty: o.qty,
  unitPriceCents: o.unitPriceCents, totalCents: o.unitPriceCents * o.qty,
});
const samePayload = (o: StoredOrder, p: Purchase) => o.customerId === p.customerId && o.bookId === p.bookId && o.qty === p.qty;
const noStore = {'Cache-Control': 'no-store'};

/** Same key: stored receipt if the payload matches, otherwise a key conflict (FR-ORDER-07). */
function replay(existing: StoredOrder, p: Purchase): Response {
  return samePayload(existing, p)
    ? Response.json(receiptOf(existing), {status: 200, headers: noStore})
    : apiError(409, 'IDEMPOTENCY_CONFLICT', 'This request key was already used for a different purchase.');
}

/** onCommitted runs only after a NEW order committed (201); it must not throw (outbox publish, spec 003). */
export async function createOrder(db: Db, request: Request, onCommitted?: (orderId: number) => Promise<void>): Promise<Response> {
  const body = await request.json().catch(() => null);
  const parsed = parsePurchase(body);
  if (!parsed.ok) return apiError(400, 'INVALID_INPUT', parsed.message);
  const p = parsed.value;

  // Normal retry path: no write needed.
  const before = await findOrderByRequestKey(db, p.requestKey);
  if (before) return replay(before, p);

  try {
    // FR-ORDER-04: one transaction. Any constraint failure rolls back every statement.
    await db.batch([
      db.prepare('INSERT INTO orders (customer_id, request_key) VALUES (?, ?)')
        .bind(p.customerId, p.requestKey),
      db.prepare('UPDATE books SET stock = stock - ? WHERE id = ?')
        .bind(p.qty, p.bookId),
      db.prepare(
        `INSERT INTO order_items (order_id, book_id, quantity, unit_price_cents)
         SELECT o.id, ?, ?, (SELECT price_cents FROM books WHERE id = ?)
         FROM orders o WHERE o.request_key = ?`,
      ).bind(p.bookId, p.qty, p.bookId, p.requestKey),
      db.prepare(
        `INSERT INTO order_events (order_id, event_type)
         SELECT id, 'order.created' FROM orders WHERE request_key = ?`,
      ).bind(p.requestKey),
    ]);
  } catch (err) {
    // FR-ORDER-06: diagnose with reads in a fixed order; never parse or return the D1 error text.
    const existing = await findOrderByRequestKey(db, p.requestKey);
    if (existing) return replay(existing, p);
    const book = await db.prepare('SELECT stock FROM books WHERE id = ?').bind(p.bookId).first<{stock: number}>();
    if (!book) return apiError(404, 'BOOK_NOT_FOUND', 'Book not found.');
    const customer = await db.prepare('SELECT 1 AS ok FROM customers WHERE id = ?').bind(p.customerId).first();
    if (!customer) return apiError(404, 'CUSTOMER_NOT_FOUND', 'Customer not found.');
    if (book.stock < p.qty) {
      return apiError(409, 'INSUFFICIENT_STOCK', book.stock === 0 ? 'This book is sold out.' : `Only ${book.stock} copies available.`);
    }
    console.error('purchase failed', err instanceof Error ? err.name : 'unknown'); // server-side only
    return apiError(500, 'INTERNAL_ERROR', 'Purchase could not be completed.');
  }

  const stored = await findOrderByRequestKey(db, p.requestKey);
  if (!stored) return apiError(500, 'INTERNAL_ERROR', 'Purchase could not be completed.');
  if (onCommitted) await onCommitted(stored.orderId);
  return Response.json(receiptOf(stored), {status: 201, headers: noStore});
}
