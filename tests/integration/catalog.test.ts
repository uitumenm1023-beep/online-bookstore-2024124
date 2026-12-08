import {describe, expect, it} from 'vitest';
import {d1} from '../helpers/d1';

// Runs against the real local Worker + an isolated D1 seeded from sql/seed.sql.
const base = process.env.TEST_BASE_URL;
if (!base) throw new Error('Run npm run test:integration (isolated local Worker).');

type Book = {id: number; title: string; author: string; priceCents: number; stock: number};
async function search(q: string) {
  const r = await fetch(`${base}/api/books/search?q=${encodeURIComponent(q)}`);
  return {status: r.status, body: await r.json() as {books?: Book[]; error?: {code: string}}};
}

describe('catalog API (AC-UI-01)', () => {
  it('lists all seeded books from D1 with price and stock', async () => {
    const r = await fetch(`${base}/api/books`);
    expect(r.status).toBe(200);
    const {books} = await r.json() as {books: Book[]};
    expect(books).toHaveLength(12);
    expect(books.find(b => b.id === 1)).toMatchObject({title: 'Database Fundamentals', priceCents: 2500, stock: 5});
    expect(books.find(b => b.id === 3)?.stock).toBe(0);
  });
  it('lists categories', async () => {
    const {categories} = await (await fetch(`${base}/api/categories`)).json() as {categories: {id: number; name: string}[]};
    expect(categories.map(c => c.name).sort()).toEqual(['AI', 'Databases', 'Programming', 'Software Engineering']);
  });
  it('returns one book by ID, 404 for a missing book, 400 for ID 0', async () => {
    expect(await (await fetch(`${base}/api/books/2`)).json()).toMatchObject({id: 2, title: 'Practical Database Indexing'});
    const missing = await fetch(`${base}/api/books/999`);
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({error: {code: 'BOOK_NOT_FOUND'}});
    expect((await fetch(`${base}/api/books/0`)).status).toBe(400);
  });
});

describe('keyword search', () => {
  it('AC-SEARCH-01: "database" returns the books whose title or author matches', async () => {
    const r = await search('database');
    expect(r.status).toBe(200);
    expect(r.body.books!.map(b => b.id)).toEqual([10, 1, 2]); // sorted by title, then id
  });
  it('AC-SEARCH-01: matches on author too', async () => {
    expect((await search('nora')).body.books!.map(b => b.id)).toEqual([9, 5]);
  });
  it('AC-SEARCH-02: "DATABASE" returns the same results', async () => {
    expect((await search('DATABASE')).body.books!.map(b => b.id)).toEqual([10, 1, 2]);
  });
  it('AC-SEARCH-03: an unmatched query returns an empty list', async () => {
    expect(await search('zzzz')).toEqual({status: 200, body: {books: []}});
  });
  it('AC-SEARCH-04: never returns more than 10 results', async () => {
    const r = await search('a'); // matches all 12 seeded books
    expect(r.status).toBe(200);
    expect(r.body.books).toHaveLength(10);
  });
  it('AC-SEARCH-05: an empty or missing query returns 400 INVALID_INPUT', async () => {
    expect(await search('')).toMatchObject({status: 400, body: {error: {code: 'INVALID_INPUT'}}});
    const missing = await fetch(`${base}/api/books/search`);
    expect(missing.status).toBe(400);
  });
  it('AC-SEARCH-06 (CHG-001): a padded query returns the same results as the trimmed one', async () => {
    expect((await search('  database  ')).body.books!.map(b => b.id)).toEqual([10, 1, 2]);
  });
  it('AC-SEARCH-06 (CHG-001): a whitespace-only query returns 400 INVALID_INPUT', async () => {
    expect(await search('   ')).toMatchObject({status: 400, body: {error: {code: 'INVALID_INPUT'}}});
  });
  it('treats LIKE wildcards literally', async () => {
    expect((await search('%')).body.books).toEqual([]);
    expect((await search('_')).body.books).toEqual([]);
  });
  it('AC-SEARCH-07 (CHG-003): valid queries longer than 48 bytes return 200 on real D1, same IDs as instr SQL', async () => {
    const cases = ['keeping data correct when two people buy the last copy', 'a'.repeat(49), 'x'.repeat(100),
      'Learning SQL Step by Step plus some extra words to be long', 'Database Fundamentals Database Fundamentals Database'];
    for (const q of cases) {
      const r = await fetch(`${base}/api/books/search?q=${encodeURIComponent(q)}`);
      expect(r.status).toBe(200);
      const api = (await r.json() as {books: {id: number}[]}).books.map(b => b.id);
      const needle = q.toLowerCase().replace(/'/g, "''");
      const sql = d1<{id: number}>('readonly', `SELECT id FROM books WHERE instr(lower(title), '${needle}') > 0 OR instr(lower(author), '${needle}') > 0 ORDER BY title, id LIMIT 10`).map(x => x.id);
      expect(api).toEqual(sql);
    }
    const nine = await fetch(`${base}/api/books/search?q=${encodeURIComponent('Learning SQL Step by Step')}`);
    expect((await nine.json() as {books: {id: number}[]}).books.map(b => b.id)).toEqual([9]);
  }, 30000);

  it('rejects a query longer than 100 characters', async () => {
    expect((await search('x'.repeat(101))).status).toBe(400);
  });
});
