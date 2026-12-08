import {describe, expect, it} from 'vitest';
import {d1, one} from '../helpers/d1';

// spec 004 — University Textbook Store on real local Workers + D1. API results are compared with direct SQL.
const write = process.env.TEST_WRITE_URL!;
const readonly = process.env.TEST_BASE_URL!;
const get = async (base: string, path: string) => {
  const r = await fetch(`${base}${path}`);
  return {status: r.status, body: await r.json() as Record<string, any>};
};
const link = async (base: string, courseId: number, body: unknown) => {
  const r = await fetch(`${base}/api/courses/${courseId}/books`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  return {status: r.status, body: await r.json() as Record<string, any>};
};
const sqlIds = (sql: string) => d1<{id: number}>('readonly', sql).map(r => r.id);

describe('textbook API vs SQL', () => {
  it('AC-EXT-01 + AC-EXT-04: CS204 returns exactly the required linked books (same IDs as direct SQL)', async () => {
    const r = await get(readonly, '/api/courses/1/books');
    expect(r.status).toBe(200);
    const api = r.body.books.map((b: {id: number}) => b.id).sort((a: number, b: number) => a - b);
    expect(api).toEqual(sqlIds('SELECT b.id FROM course_books cb JOIN books b ON b.id = cb.book_id WHERE cb.course_id = 1 AND cb.required = 1 ORDER BY b.id'));
    expect(api).toEqual([1, 9, 10]);
    const all = await get(readonly, '/api/courses/1/books?all=true');
    expect(all.body.books.map((b: {id: number}) => b.id).sort((a: number, b: number) => a - b)).toEqual([1, 2, 3, 9, 10]);
  });

  it('AC-EXT-02: book 9 is linked to two courses and appears in both course lists', async () => {
    expect(sqlIds('SELECT course_id AS id FROM course_books WHERE book_id = 9 ORDER BY course_id')).toEqual([1, 2]);
    for (const c of [1, 2]) expect((await get(readonly, `/api/courses/${c}/books`)).body.books.map((b: {id: number}) => b.id)).toContain(9);
  });

  it('AC-EXT-05: unknown course → 404 COURSE_NOT_FOUND; course list includes the empty course', async () => {
    expect(await get(readonly, '/api/courses/999/books')).toEqual({status: 404, body: {error: {code: 'COURSE_NOT_FOUND', message: 'Course not found.'}}});
    const list = await get(readonly, '/api/courses');
    expect(list.body.courses.find((c: {code: string}) => c.code === 'CS999')).toMatchObject({bookCount: 0});
  });

  it('AC-EXT-03: linking works once; the duplicate is rejected with 409 and D1 still has one row', async () => {
    expect(await link(write, 5, {bookId: 4})).toEqual({status: 201, body: {courseId: 5, bookId: 4, required: true}});
    const dup = await link(write, 5, {bookId: 4});
    expect([dup.status, dup.body.error.code]).toEqual([409, 'DUPLICATE_LINK']);
    expect(one('write', 'SELECT COUNT(*) AS n FROM course_books WHERE course_id = 5 AND book_id = 4')).toEqual({n: 1});
    expect((await get(write, '/api/courses/5/books')).body.books.map((b: {id: number}) => b.id)).toEqual([4]);
  });

  it('link mutation is write-guarded: 403 on the read-only Worker and no row is written', async () => {
    const r = await link(readonly, 5, {bookId: 8});
    expect([r.status, r.body.error.code]).toEqual([403, 'WRITES_DISABLED']);
    expect(one('readonly', 'SELECT COUNT(*) AS n FROM course_books WHERE course_id = 5')).toEqual({n: 0});
  });
});
