import type {Book, Category, Health, Purchase, Receipt, RankedBook} from './types';
export type ErrorCode = 'INVALID_INPUT' | 'WRITES_DISABLED' | 'CUSTOMER_NOT_FOUND' | 'BOOK_NOT_FOUND' |
  'INSUFFICIENT_STOCK' | 'IDEMPOTENCY_CONFLICT' | 'RATE_LIMITED' | 'DEPENDENCY_UNAVAILABLE' |
  'INTERNAL_ERROR' | 'NOT_IMPLEMENTED' | 'NOT_FOUND' | 'METHOD_NOT_ALLOWED' | 'UNKNOWN';
export class ApiError extends Error {
  constructor(public status: number, public code: ErrorCode, message: string) { super(message); this.name = 'ApiError'; }
}
async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, init);
  if (!r.ok) {
    const body = await r.json().catch(() => null) as {error?: {code?: ErrorCode; message?: string}} | null;
    throw new ApiError(r.status, body?.error?.code ?? 'UNKNOWN', body?.error?.message ?? `HTTP ${r.status}`);
  }
  // TODO: Lab 1+ validate runtime shape at each real API boundary.
  return await r.json() as T;
}
export async function getHealth(signal?: AbortSignal): Promise<Health> {
  const h = await json<Health>('/api/health', {signal});
  if (h?.status !== 'ok' || h.d1 !== 1) throw new Error('Invalid health response');
  return h;
}
// Runtime shape checks at the API boundary: never render data that is not a real D1 record.
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
export function isBook(v: unknown): v is Book {
  const b = v as Book | null;
  return !!b && isInt(b.id) && typeof b.title === 'string' && typeof b.author === 'string' &&
    isInt(b.priceCents) && isInt(b.stock);
}
function booksOf(v: {books?: unknown}): {books: Book[]} {
  if (!Array.isArray(v?.books) || !v.books.every(isBook)) throw new Error('Invalid books response');
  return {books: v.books};
}
export async function getCategories(signal?: AbortSignal): Promise<{categories: Category[]}> {
  const v = await json<{categories?: unknown}>('/api/categories', {signal});
  const ok = Array.isArray(v?.categories) && v.categories.every((c: Category) => isInt(c?.id) && typeof c?.name === 'string');
  if (!ok) throw new Error('Invalid categories response');
  return v as {categories: Category[]};
}
export const getBooks = async (signal?: AbortSignal) => booksOf(await json('/api/books', {signal}));
export async function getBook(id: number, signal?: AbortSignal): Promise<Book> {
  const b = await json<unknown>(`/api/books/${id}`, {signal});
  if (!isBook(b)) throw new Error('Invalid book response');
  return b;
}
export type SearchEngine = 'like' | 'fts';
export const searchBooks = async (q: string, signal?: AbortSignal, engine: SearchEngine = 'like') =>
  booksOf(await json(`/api/books/search?q=${encodeURIComponent(q)}${engine === 'fts' ? '&engine=fts' : ''}`, {signal}));
export async function purchase(body: Purchase): Promise<Receipt> {
  const r = await json<Receipt>('/api/orders', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  const ok = isInt(r?.orderId) && r.bookId === body.bookId && r.qty === body.qty && isInt(r.unitPriceCents) && isInt(r.totalCents);
  if (!ok) throw new Error('Invalid receipt response');
  return r;
}
export const getOrderStatus = (id: number, key: string) => json<{status: 'pending' | 'processed'}>(`/api/orders/${id}/status`, {headers: {'X-Request-Key': key}});
export const semanticSearch = (q: string, signal?: AbortSignal) => json<{books: RankedBook[]}>(`/api/books/semantic?q=${encodeURIComponent(q)}`, {signal});
export const recommend = (question: string, signal?: AbortSignal) => json<{answer: string; books: Book[]}>('/api/recommendations', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({question}), signal});
