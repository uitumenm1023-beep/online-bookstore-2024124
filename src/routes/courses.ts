// Individual extension: University Textbook Store (spec 004, FR-EXT-*).
// courses M:N books through the junction table course_books (composite PK (course_id, book_id)).
import {apiError} from '../http';
import {json, isPositiveInt, type Db} from '../db';
import {toBook} from './catalog';

type BookRow = {id: number; category_id: number; title: string; author: string; description: string | null; price_cents: number; stock: number; required: number};

export async function listCourses(db: Db): Promise<Response> {
  const {results} = await db.prepare(
    `SELECT c.id, c.code, c.name,
            COUNT(cb.book_id) AS bookCount,
            COALESCE(SUM(cb.required), 0) AS requiredCount
     FROM courses c LEFT JOIN course_books cb ON cb.course_id = c.id
     GROUP BY c.id, c.code, c.name
     ORDER BY c.code, c.id`,
  ).all<{id: number; code: string; name: string; bookCount: number; requiredCount: number}>();
  return json({courses: results});
}

/**
 * GET /api/courses/:id/books[?all=true]
 * Default: required textbooks only (CHG-002, AC-EXT-06). all=true: required and optional.
 * The JOIN goes through course_books, never through books.category_id (see docs/ai-error-analysis.md).
 */
export async function courseBooks(db: Db, courseId: number, url: URL): Promise<Response> {
  const all = url.searchParams.get('all');
  if (all !== null && all !== 'true' && all !== 'false') return apiError(400, 'INVALID_INPUT', 'all must be "true" or "false".');
  const course = await db.prepare('SELECT id, code, name FROM courses WHERE id = ?').bind(courseId)
    .first<{id: number; code: string; name: string}>();
  if (!course) return apiError(404, 'COURSE_NOT_FOUND', 'Course not found.');
  const {results} = await db.prepare(
    `SELECT b.id, b.category_id, b.title, b.author, b.description, b.price_cents, b.stock, cb.required
     FROM course_books cb
     JOIN books b ON b.id = cb.book_id
     WHERE cb.course_id = ?1 AND (?2 = 1 OR cb.required = 1)
     ORDER BY cb.required DESC, b.title, b.id`,
  ).bind(courseId, all === 'true' ? 1 : 0).all<BookRow>();
  return json({course, all: all === 'true', books: results.map(r => ({...toBook(r), required: r.required === 1}))});
}

/** POST /api/courses/:id/books {bookId, required?} — write-guarded in src/index.ts. */
export async function linkBook(db: Db, courseId: number, request: Request): Promise<Response> {
  const body = await request.json().catch(() => null) as {bookId?: unknown; required?: unknown} | null;
  if (!body || typeof body !== 'object' || !isPositiveInt(body.bookId)) return apiError(400, 'INVALID_INPUT', 'bookId must be a positive integer.');
  if (body.required !== undefined && typeof body.required !== 'boolean') return apiError(400, 'INVALID_INPUT', 'required must be true or false.');
  const required = body.required === false ? 0 : 1;
  try {
    await db.prepare('INSERT INTO course_books (course_id, book_id, required) VALUES (?, ?, ?)')
      .bind(courseId, body.bookId, required).run();
  } catch {
    // Diagnose with reads (never parse D1 error text): duplicate link → unknown course → unknown book.
    const dup = await db.prepare('SELECT 1 AS ok FROM course_books WHERE course_id = ? AND book_id = ?').bind(courseId, body.bookId).first();
    if (dup) return apiError(409, 'DUPLICATE_LINK', 'This book is already linked to this course.');
    if (!await db.prepare('SELECT 1 AS ok FROM courses WHERE id = ?').bind(courseId).first()) return apiError(404, 'COURSE_NOT_FOUND', 'Course not found.');
    if (!await db.prepare('SELECT 1 AS ok FROM books WHERE id = ?').bind(body.bookId).first()) return apiError(404, 'BOOK_NOT_FOUND', 'Book not found.');
    return apiError(500, 'INTERNAL_ERROR', 'The link could not be saved.');
  }
  return json({courseId, bookId: body.bookId, required: required === 1}, 201);
}
