import {describe, expect, it} from 'vitest';
import {courseBooks, linkBook, listCourses} from '../../src/routes/courses';
import {testDb} from '../helpers/sqlite-d1';

// spec 004 — University Textbook Store, on the real migration 0004 and seed (node:sqlite).
const url = (q = '') => new URL(`http://x/api/courses/1/books${q}`);
const post = (body: unknown) => new Request('http://x', {method: 'POST', body: JSON.stringify(body)});
const ids = async (r: Response) => ((await r.json()) as {books: {id: number}[]}).books.map(b => b.id).sort((a, b) => a - b);

describe('University Textbook Store', () => {
  it('AC-EXT-01: one course links many books (CS204 → 1, 9, 10 required; 2, 3 optional)', async () => {
    const db = testDb();
    expect(await ids(await courseBooks(db, 1, url('?all=true')))).toEqual([1, 2, 3, 9, 10]);
  });

  it('AC-EXT-02: one book links many courses (book 9 is in CS204 and DS210)', () => {
    const db = testDb();
    expect(db.rows('SELECT c.code FROM course_books cb JOIN courses c ON c.id = cb.course_id WHERE cb.book_id = 9 ORDER BY c.code'))
      .toEqual([{code: 'CS204'}, {code: 'DS210'}]);
  });

  it('AC-EXT-03: a duplicate link is rejected by the composite PK (SQL) and by the API (409 DUPLICATE_LINK)', async () => {
    const db = testDb();
    expect(() => db.exec('INSERT INTO course_books (course_id, book_id) VALUES (1, 9)')).toThrow(/UNIQUE|PRIMARY/i);
    const r = await linkBook(db, 1, post({bookId: 9}));
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({error: {code: 'DUPLICATE_LINK', message: expect.any(String)}});
    expect(db.one('SELECT COUNT(*) AS n FROM course_books WHERE course_id = 1 AND book_id = 9').n).toBe(1);
  });

  it('AC-EXT-04: GET returns exactly the linked required books, with current D1 price and stock', async () => {
    const db = testDb();
    db.exec('UPDATE books SET price_cents = 1111 WHERE id = 9');
    const r = await courseBooks(db, 1, url());
    const body = await r.json() as {course: {code: string}; books: {id: number; priceCents: number; required: boolean}[]};
    expect(body.course.code).toBe('CS204');
    expect(body.books.map(b => b.id).sort((a, b) => a - b)).toEqual([1, 9, 10]);
    expect(body.books.every(b => b.required)).toBe(true);
    expect(body.books.find(b => b.id === 9)?.priceCents).toBe(1111);
  });

  it('AC-EXT-05: unknown course → 404 COURSE_NOT_FOUND; empty course → 200 []', async () => {
    const db = testDb();
    const r = await courseBooks(db, 999, url());
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({error: {code: 'COURSE_NOT_FOUND', message: expect.any(String)}});
    expect(await ids(await courseBooks(db, 5, url('?all=true')))).toEqual([]);
  });

  it('AC-EXT-06 (CHG-002): required only by default; all=true adds optional books; bad all → 400', async () => {
    const db = testDb();
    expect(await ids(await courseBooks(db, 2, url()))).toEqual([9]);
    expect(await ids(await courseBooks(db, 2, url('?all=true')))).toEqual([6, 9]);
    expect(await ids(await courseBooks(db, 2, url('?all=false')))).toEqual([9]);
    expect((await courseBooks(db, 2, url('?all=yes'))).status).toBe(400);
  });

  it('linking: new link 201 (and appears in GET); unknown course/book 404; bad body 400', async () => {
    const db = testDb();
    const r = await linkBook(db, 5, post({bookId: 8, required: false}));
    expect(r.status).toBe(201);
    expect(await r.json()).toEqual({courseId: 5, bookId: 8, required: false});
    expect(await ids(await courseBooks(db, 5, url('?all=true')))).toEqual([8]);
    expect((await linkBook(db, 999, post({bookId: 1}))).status).toBe(404);
    const nb = await linkBook(db, 1, post({bookId: 9999}));
    expect([nb.status, (await nb.json() as {error: {code: string}}).error.code]).toEqual([404, 'BOOK_NOT_FOUND']);
    for (const b of [{}, {bookId: 0}, {bookId: '1'}, {bookId: 1, required: 'yes'}]) expect((await linkBook(db, 1, post(b))).status).toBe(400);
  });

  it('course list uses LEFT JOIN + GROUP BY so a course with no books still appears with count 0', async () => {
    const db = testDb();
    const {courses} = await (await listCourses(db)).json() as {courses: {code: string; bookCount: number; requiredCount: number}[]};
    expect(courses.map(c => [c.code, c.bookCount, c.requiredCount])).toEqual([
      ['AI330', 3, 3], ['CS204', 5, 3], ['CS999', 0, 0], ['DS210', 2, 1], ['SE310', 3, 2]]);
  });
});

// Labelled FAULT EXERCISE (docs/ai-error-analysis.md, fault F-1). This is an instructor-style seeded
// incorrect query, NOT an observed agent error: it joins books to courses through books.category_id
// instead of the course_books junction table. The test proves our AC-EXT-04 check detects it.
describe('fault exercise F-1: wrong JOIN through category_id', () => {
  const WRONG = `SELECT b.id FROM books b JOIN courses c ON c.id = b.category_id WHERE c.id = 1 ORDER BY b.id`;
  const RIGHT = `SELECT b.id FROM course_books cb JOIN books b ON b.id = cb.book_id WHERE cb.course_id = 1 AND cb.required = 1 ORDER BY b.id`;
  it('the wrong query returns category 1 books, which violates AC-EXT-04', () => {
    const db = testDb();
    expect(db.rows(WRONG).map(r => r.id)).toEqual([1, 2, 3, 9, 10, 12]);
    expect(db.rows(RIGHT).map(r => r.id)).toEqual([1, 9, 10]);
    expect(db.rows(WRONG)).not.toEqual(db.rows(RIGHT));
  });
});
