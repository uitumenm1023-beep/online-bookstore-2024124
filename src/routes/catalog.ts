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

/** D1's maximum LIKE/GLOB pattern length in bytes (CHG-003). */
export const D1_LIKE_PATTERN_MAX_BYTES = 50;
export const fitsLikeLimit = (pattern: string) => new TextEncoder().encode(pattern).length <= D1_LIKE_PATTERN_MAX_BYTES;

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

/**
 * FR-FTS-02: turn user input into a safe FTS5 MATCH expression.
 * Only letter/number runs are kept (the same characters the unicode61 tokenizer indexes), each is
 * quoted and given a prefix `*`, and tokens are ANDed. So input like `title:x OR "` can never be
 * parsed as FTS syntax. Returns null when no searchable token remains.
 */
export function buildFtsQuery(q: string): string | null {
  const tokens = q.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  if (!tokens) return null;
  return tokens.slice(0, 10).map(t => `"${t}"*`).join(' ');
}

async function searchBooksFts(db: Db, q: string) {
  const match = buildFtsQuery(q);
  if (!match) return json({books: []});
  const {results} = await db.prepare(
    `SELECT b.id, b.category_id, b.title, b.author, b.description, b.price_cents, b.stock
     FROM books_fts JOIN books b ON b.id = books_fts.rowid
     WHERE books_fts MATCH ?1
     ORDER BY bm25(books_fts), b.title, b.id
     LIMIT ?2`,
  ).bind(match, SEARCH_LIMIT).all<BookRow>();
  return json({books: results.map(toBook)});
}

export async function searchBooks(db: Db, url: URL) {
  const parsed = parseSearchQuery(url.searchParams.get('q'));
  if (!parsed.ok) return apiError(400, 'INVALID_INPUT', parsed.message);
  const engine = url.searchParams.get('engine');
  if (engine === 'fts') return searchBooksFts(db, parsed.q);
  if (engine !== null && engine !== 'like') return apiError(400, 'INVALID_INPUT', 'engine must be "like" or "fts".');
  // Case-insensitive literal substring match on title or author.
  // lower() on both sides makes the match independent of input case (AC-SEARCH-02).
  const needle = parsed.q.toLowerCase();
  const pattern = `%${escapeLike(needle)}%`;
  // FR-SEARCH-07 (CHG-003): D1 rejects LIKE patterns over 50 bytes. instr() is the same literal substring
  // test without a pattern, so long valid queries get identical results instead of a 500.
  const sql = fitsLikeLimit(pattern)
    ? `SELECT ${BOOK_COLUMNS} FROM books
       WHERE lower(title) LIKE ?1 ESCAPE '\\' OR lower(author) LIKE ?1 ESCAPE '\\'
       ORDER BY title, id
       LIMIT ?2`
    : `SELECT ${BOOK_COLUMNS} FROM books
       WHERE instr(lower(title), ?1) > 0 OR instr(lower(author), ?1) > 0
       ORDER BY title, id
       LIMIT ?2`;
  const {results} = await db.prepare(sql).bind(fitsLikeLimit(pattern) ? pattern : needle, SEARCH_LIMIT).all<BookRow>();
  return json({books: results.map(toBook)});
}
