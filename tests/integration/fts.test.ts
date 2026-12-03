import {describe, expect, it} from 'vitest';
import {d1, one} from '../helpers/d1';

const write = process.env.TEST_WRITE_URL;
if (!write) throw new Error('Run npm run test:integration (isolated local Workers).');

async function fts(q: string) {
  const r = await fetch(`${write}/api/books/search?q=${encodeURIComponent(q)}&engine=fts`);
  return {status: r.status, body: await r.json() as {books?: {id: number; title: string}[]; error?: {code: string}}};
}
const ids = async (q: string) => (await fts(q)).body.books!.map(b => b.id);

describe('FTS5 search (AC-FTS-02)', () => {
  it('matches word prefixes: "databa" finds the three Database books', async () => {
    expect((await ids('databa')).sort((a, b) => a - b)).toEqual([1, 2, 10]);
  });
  it('ANDs several words: "sql step" finds Learning SQL Step by Step', async () => {
    expect(await ids('sql step')).toEqual([9]);
  });
  it('is case-insensitive and searches authors', async () => {
    expect((await ids('NORA')).sort((a, b) => a - b)).toEqual([5, 9]);
  });
  it('matches whole words, unlike LIKE substring search ("atab" finds nothing with FTS)', async () => {
    expect(await ids('atab')).toEqual([]);
    const like = await fetch(`${write}/api/books/search?q=atab`);
    expect(((await like.json()) as {books: unknown[]}).books.length).toBeGreaterThan(0);
  });
  it('treats FTS syntax characters as plain text instead of failing', async () => {
    for (const q of ['"', 'title:database', 'database OR', 'NEAR(', '*', '-sql', 'data*base']) {
      const r = await fts(q);
      expect(r.status, q).toBe(200);
    }
    expect(await ids('title:database')).toEqual(await ids('title database'));
  });
  it('keeps the Lab 1 validation (empty → 400) and rejects an unknown engine', async () => {
    expect((await fts('   ')).status).toBe(400);
    expect((await fetch(`${write}/api/books/search?q=sql&engine=magic`)).status).toBe(400);
  });
  it('never returns more than 10 results', async () => {
    expect((await ids('fixture')).length).toBe(10);
  });
});

describe('FTS5 stays in sync with books (AC-FTS-01)', () => {
  it('INSERT, UPDATE of title and DELETE are reflected in FTS results', async () => {
    d1('write', "INSERT INTO books (id, category_id, title, author, price_cents, stock) VALUES (3001, 1, 'Zebra Query Patterns', 'Sync Tester', 100, 1)");
    expect(await ids('zebra')).toEqual([3001]);

    d1('write', "UPDATE books SET title = 'Yak Index Recipes' WHERE id = 3001");
    expect(await ids('zebra')).toEqual([]);
    expect(await ids('yak')).toEqual([3001]);

    // A stock-only update must not disturb the index.
    d1('write', 'UPDATE books SET stock = 0 WHERE id = 3001');
    expect(await ids('yak')).toEqual([3001]);

    d1('write', 'DELETE FROM books WHERE id = 3001');
    expect(await ids('yak')).toEqual([]);
    expect(one('write', "SELECT COUNT(*) AS n FROM books_fts WHERE books_fts MATCH '\"yak\"'")).toEqual({n: 0});
  }, 60000);

  it('the FTS index row count equals the books row count', async () => {
    const r = one<{books: number; fts: number}>('write',
      "SELECT (SELECT COUNT(*) FROM books) AS books, (SELECT COUNT(*) FROM books_fts WHERE books_fts MATCH '\"fixture\" OR \"example\" OR \"sample\" OR \"demo\" OR \"tester\"') AS fts");
    expect(r.fts).toBe(r.books);
  }, 30000);
});
