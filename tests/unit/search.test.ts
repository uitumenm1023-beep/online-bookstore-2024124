import {describe, expect, it} from 'vitest';
import {escapeLike, MAX_QUERY_LENGTH, parseSearchQuery, toBook} from '../../src/routes/catalog';

describe('search query validation (AC-SEARCH-05)', () => {
  it('rejects a missing or empty query', () => {
    expect(parseSearchQuery(null).ok).toBe(false);
    expect(parseSearchQuery('').ok).toBe(false);
  });
  it('rejects a query longer than the limit', () => {
    expect(parseSearchQuery('x'.repeat(MAX_QUERY_LENGTH + 1)).ok).toBe(false);
    expect(parseSearchQuery('x'.repeat(MAX_QUERY_LENGTH))).toEqual({ok: true, q: 'x'.repeat(MAX_QUERY_LENGTH)});
  });
  it('accepts a normal query', () => {
    expect(parseSearchQuery('database')).toEqual({ok: true, q: 'database'});
  });
});

describe('CHG-001 / AC-SEARCH-06: whitespace trimming', () => {
  it('trims leading and trailing whitespace', () => {
    expect(parseSearchQuery('  database  ')).toEqual({ok: true, q: 'database'});
    expect(parseSearchQuery('\tdatabase\n')).toEqual({ok: true, q: 'database'});
  });
  it('rejects a whitespace-only query', () => {
    expect(parseSearchQuery('   ').ok).toBe(false);
  });
  it('applies the length limit after trimming', () => {
    expect(parseSearchQuery(`  ${'x'.repeat(MAX_QUERY_LENGTH)}  `).ok).toBe(true);
  });
  it('keeps inner spaces', () => {
    expect(parseSearchQuery(' sql step ')).toEqual({ok: true, q: 'sql step'});
  });
});

describe('LIKE escaping', () => {
  it('escapes %, _ and backslash so they match literally', () => {
    expect(escapeLike('100%')).toBe('100\\%');
    expect(escapeLike('a_b')).toBe('a\\_b');
    expect(escapeLike('c:\\x')).toBe('c:\\\\x');
    expect(escapeLike('database')).toBe('database');
  });
});

describe('row mapping', () => {
  it('maps snake_case D1 columns to the API Book shape', () => {
    expect(toBook({id: 1, category_id: 2, title: 'T', author: 'A', description: null, price_cents: 2500, stock: 0}))
      .toEqual({id: 1, title: 'T', author: 'A', priceCents: 2500, stock: 0, description: undefined, categoryId: 2});
  });
});

// CHG-003 (FR-SEARCH-07 / AC-SEARCH-07): D1 rejects LIKE patterns over 50 bytes.
import {fitsLikeLimit, searchBooks} from '../../src/routes/catalog';
import {testDb} from '../helpers/sqlite-d1';
describe('CHG-003 long keyword queries', () => {
  it('fitsLikeLimit counts bytes of the whole pattern (48 ASCII chars + two % = 50)', () => {
    expect(fitsLikeLimit(`%${'a'.repeat(48)}%`)).toBe(true);
    expect(fitsLikeLimit(`%${'a'.repeat(49)}%`)).toBe(false);
    expect(fitsLikeLimit(`%${'é'.repeat(24)}%`)).toBe(true);  // 2 bytes each → 50
    expect(fitsLikeLimit(`%${'é'.repeat(25)}%`)).toBe(false);
  });
  it('the instr path returns the same IDs as the LIKE path for the same query', async () => {
    const db = testDb();
    const ids = async (q: string) => ((await (await searchBooks(db, new URL(`http://x/api/books/search?q=${encodeURIComponent(q)}`))).json()) as {books: {id: number}[]}).books.map(b => b.id);
    // Short query → LIKE path. The same text padded to > 48 bytes cannot be compared directly, so compare
    // the instr SQL with the LIKE SQL on the real seed for several needles.
    for (const needle of ['database', 'sample', 'step by step', '%', '_']) {
      const like = db.rows(`SELECT id FROM books WHERE lower(title) LIKE '%' || ? || '%' ESCAPE '\\' OR lower(author) LIKE '%' || ? || '%' ESCAPE '\\' ORDER BY title, id`.replace(/\?/g, `'${needle.replace(/[\\%_]/g, c => '\\' + c)}'`)).map(r => r.id);
      const instr = db.rows(`SELECT id FROM books WHERE instr(lower(title), '${needle}') > 0 OR instr(lower(author), '${needle}') > 0 ORDER BY title, id`).map(r => r.id);
      expect(instr).toEqual(like);
    }
    expect(await ids('learning sql step by step and other long words here!')).toEqual([]);
    expect(await ids('Learning SQL Step by Step')).toEqual([9]);
  });
});
