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
export const getCategories = () => json<{categories: Category[]}>('/api/categories');
export const getBooks = () => json<{books: Book[]}>('/api/books');
export const getBook = (id: number) => json<Book>(`/api/books/${id}`);
export const searchBooks = (q: string, signal?: AbortSignal) => json<{books: Book[]}>(`/api/books/search?q=${encodeURIComponent(q)}`, {signal});
export const purchase = (body: Purchase) => json<Receipt>('/api/orders', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
export const getOrderStatus = (id: number, key: string) => json<{status: 'pending' | 'processed'}>(`/api/orders/${id}/status`, {headers: {'X-Request-Key': key}});
export const semanticSearch = (q: string, signal?: AbortSignal) => json<{books: RankedBook[]}>(`/api/books/semantic?q=${encodeURIComponent(q)}`, {signal});
export const recommend = (question: string, signal?: AbortSignal) => json<{answer: string; books: Book[]}>('/api/recommendations', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({question}), signal});
