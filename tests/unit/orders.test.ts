import {describe, expect, it} from 'vitest';
import {MAX_QTY, parsePurchase} from '../../src/routes/orders';
import {buildFtsQuery} from '../../src/routes/catalog';

const valid = {customerId: 1, bookId: 2, qty: 1, requestKey: '7f1c2a8e-1111-4c4c-9999-0123456789ab'};

describe('purchase validation (FR-ORDER-03, AC-ORDER-07)', () => {
  it('accepts a valid purchase and ignores extra fields such as a price', () => {
    expect(parsePurchase({...valid, priceCents: 1})).toEqual({ok: true, value: valid});
  });
  it.each([
    ['qty 0', {...valid, qty: 0}], ['negative qty', {...valid, qty: -2}], ['fractional qty', {...valid, qty: 1.5}],
    ['qty above limit', {...valid, qty: MAX_QTY + 1}], ['qty as string', {...valid, qty: '1'}],
    ['missing customer', {...valid, customerId: undefined}], ['customer 0', {...valid, customerId: 0}],
    ['book as string', {...valid, bookId: '2'}], ['short key', {...valid, requestKey: 'abc'}],
    ['key with spaces', {...valid, requestKey: 'abc def ghi'}], ['key too long', {...valid, requestKey: 'k'.repeat(65)}],
    ['array body', [valid]], ['null body', null],
  ])('rejects %s', (_label, body) => {
    expect(parsePurchase(body).ok).toBe(false);
  });
});

describe('FTS5 query builder (FR-FTS-02)', () => {
  it('quotes each word and adds a prefix star', () => {
    expect(buildFtsQuery('Database  design')).toBe('"database"* "design"*');
  });
  it('drops FTS operators and punctuation so input is never FTS syntax', () => {
    expect(buildFtsQuery('title:x OR "y" NEAR(')).toBe('"title"* "x"* "or"* "y"* "near"*');
    expect(buildFtsQuery('-sql*')).toBe('"sql"*');
  });
  it('returns null when nothing searchable is left', () => {
    expect(buildFtsQuery('%%% "" ***')).toBeNull();
  });
});
