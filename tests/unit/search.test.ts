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
