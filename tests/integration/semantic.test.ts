import {describe, expect, it} from 'vitest';
import {d1, one} from '../helpers/d1';

// spec 003 on a real local Worker with AI_MODE=fake (deterministic embeddings; fake index has stale ID 9999).
const write = process.env.TEST_WRITE_URL!;
const readonly = process.env.TEST_BASE_URL!;
type B = {id: number; priceCents: number; stock: number; title: string; score?: number; reason?: string};
const sem = async (base: string, q: string) => {
  const r = await fetch(`${base}/api/books/semantic?q=${encodeURIComponent(q)}`);
  return {status: r.status, body: await r.json() as {books: B[]; error?: {code: string}}};
};
const ask = async (base: string, question: string) => {
  const r = await fetch(`${base}/api/recommendations`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({question})});
  return {status: r.status, body: await r.json() as {match: boolean; books: B[]; error?: {code: string}}};
};

describe('semantic search API', () => {
  it('AC-SEM-01 + AC-SEM-02: ranked existing D1 books; stale vector 9999 filtered; fields equal D1', async () => {
    const r = await sem(write, 'database design normalization');
    expect(r.status).toBe(200);
    expect(r.body.books[0].id).toBe(10);
    expect(r.body.books.map(b => b.id)).not.toContain(9999);
    for (const b of r.body.books) {
      expect(one('write', `SELECT price_cents AS priceCents, stock FROM books WHERE id = ${b.id}`)).toEqual({priceCents: b.priceCents, stock: b.stock});
    }
    const scores = r.body.books.map(b => b.score!);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('empty query → 400 INVALID_INPUT; dependency failure → 503 DEPENDENCY_UNAVAILABLE', async () => {
    expect((await sem(write, '  ')).status).toBe(400);
    const f = await sem(write, 'simulate-ai-failure');
    expect([f.status, f.body.error?.code]).toEqual([503, 'DEPENDENCY_UNAVAILABLE']);
  });
});

describe('grounded recommendations API', () => {
  it('AC-RAG-01 + AC-RAG-02: only verified IDs (fake model also says 777); a changed D1 price is shown', async () => {
    d1('write', 'UPDATE books SET price_cents = 2222 WHERE id = 10');
    const r = await ask(write, 'database design normalization');
    expect(r.status).toBe(200);
    expect(r.body.match).toBe(true);
    expect(r.body.books.map(b => b.id)).not.toContain(777);
    expect(r.body.books.find(b => b.id === 10)?.priceCents).toBe(2222);
    for (const b of r.body.books) expect(b.reason).not.toMatch(/\$|\d/); // the fake model wrote "$1.00 and 99 in stock"
  });

  it('AC-RAG-03: no relevant book → explicit no-match; AI failure → 503', async () => {
    expect((await ask(write, '?!?! ...')).body).toEqual({match: false, answer: expect.any(String), books: []});
    expect((await ask(write, 'simulate-ai-failure')).status).toBe(503);
  });
});

describe('AC-SEC-01 rate limiting (read-only Worker, limit 5 per minute)', () => {
  it('a burst beyond the limit returns 429 RATE_LIMITED without calling AI', async () => {
    const results = [];
    for (let i = 0; i < 8; i++) results.push(await sem(readonly, 'simulate-ai-failure'));
    const codes = results.map(r => r.status);
    // The first 5 reach the (failing fake) AI → 503; the rest are stopped before any AI call → 429.
    expect(codes.slice(0, 5)).toEqual([503, 503, 503, 503, 503]);
    expect(codes.slice(5)).toEqual([429, 429, 429]);
    expect(results[7].body.error?.code).toBe('RATE_LIMITED');
    const rec = await ask(readonly, 'sql');
    expect([rec.status, rec.body.error?.code]).toEqual([429, 'RATE_LIMITED']);
  });
});
