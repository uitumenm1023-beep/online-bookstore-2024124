// Catalog and keyword search routes (spec 001-catalog-search).
import {apiError} from '../http';

// The subset of D1Database used here. Structural, so unit tests can import this file
// without the generated Worker types; the real env.DB satisfies it.
interface Stmt {
  bind(...values: unknown[]): Stmt;
  all<T = unknown>(): Promise<{results: T[]}>;
  first<T = unknown>(): Promise<T | null>;
}
interface Db { prepare(query: string): Stmt }

export const SEARCH_LIMIT = 10;
export const MAX_QUERY_LENGTH = 100;

type BookRow = {
  id: number; category_id: number; title: string; author: string;
  description: string | null; price_cents: number; stock: number;
};

const BOOK_COLUMNS = 'id, category_id, title, author, description, price_cents, stock';

export function toBook(r: BookRow) {
  return {
    id: r.id, title: r.title, author: r.author, priceCents: r.price_cents, stock: r.stock,
    description: r.description ?? undefined, categoryId: r.category_id,
  };
}

const json = (body: unknown) => Response.json(body, {headers: {'Cache-Control': 'no-store'}});

/** Escape LIKE wildcards so user input is matched literally (used with ESCAPE '\'). */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, ch => '\\' + ch);
}

export type SearchQuery = {ok: true; q: string} | {ok: false; message: string};

/** Validate the raw ?q= value. Returns the text that is matched against title/author. */
export function parseSearchQuery(raw: string | null): SearchQuery {
  const q = (raw ?? '').trim(); // FR-SEARCH-06 (CHG-001): trim before validation and matching
  if (q.length === 0) return {ok: false, message: 'Search query must not be empty.'};
  if (q.length > MAX_QUERY_LENGTH) return {ok: false, message: `Search query must be at most ${MAX_QUERY_LENGTH} characters.`};
  return {ok: true, q};
}

export async function listCategories(db: Db) {
  const {results} = await db.prepare('SELECT id, name FROM categories ORDER BY name, id').all<{id: number; name: string}>();
  return json({categories: results});
}

export async function listBooks(db: Db) {
  const {results} = await db.prepare(`SELECT ${BOOK_COLUMNS} FROM books ORDER BY title, id`).all<BookRow>();
  return json({books: results.map(toBook)});
}

export async function getBook(db: Db, id: number) {
  const row = await db.prepare(`SELECT ${BOOK_COLUMNS} FROM books WHERE id = ?`).bind(id).first<BookRow>();
  if (!row) return apiError(404, 'BOOK_NOT_FOUND', 'Book not found.');
  return json(toBook(row));
}

export async function searchBooks(db: Db, url: URL) {
  const parsed = parseSearchQuery(url.searchParams.get('q'));
  if (!parsed.ok) return apiError(400, 'INVALID_INPUT', parsed.message);
  // Case-insensitive literal substring match on title or author.
  // lower() on both sides makes the match independent of input case (AC-SEARCH-02).
  const pattern = `%${escapeLike(parsed.q.toLowerCase())}%`;
  const {results} = await db.prepare(
    `SELECT ${BOOK_COLUMNS} FROM books
     WHERE lower(title) LIKE ?1 ESCAPE '\\' OR lower(author) LIKE ?1 ESCAPE '\\'
     ORDER BY title, id
     LIMIT ?2`,
  ).bind(pattern, SEARCH_LIMIT).all<BookRow>();
  return json({books: results.map(toBook)});
}
