# Plan — 004 University Textbook Store

Status: **Proposed 2026-12-08 — awaiting student approval**

| Layer | File | What |
|---|---|---|
| Migration | `migrations/0004_textbooks.sql` | `courses`, `course_books` (composite PK, `required`), index `idx_course_books_book_id` |
| Seed | `sql/seed.sql` | 5 synthetic courses (CS204, DS210, SE310, AI330, CS999 empty) and 13 links; `ON CONFLICT DO NOTHING` so re-seeding is safe |
| API | `src/routes/courses.ts` | list (LEFT JOIN + GROUP BY), course books (JOIN through the junction), link (INSERT + diagnosis) |
| Routing | `src/index.ts` | GET `/api/courses`, GET/POST `/api/courses/:id/books`; POST is behind the write guard |
| React | `client/components/TextbookPanel.tsx` | dropdown, optional toggle, cards → BookDetail |
| Tests | `tests/unit/courses.test.ts` (node:sqlite, real migration), `tests/integration/courses.test.ts` (real Worker, API vs SQL), `tests/ui/lab3.test.tsx` | AC-EXT-01..06, fault exercise F-1 |

**Index choice:** the PK `(course_id, book_id)` already serves "books of a course" (leftmost column).
"Which courses use this book?" needs `book_id` first, so `idx_course_books_book_id` is added.

**Design changed since Dec 1 (draft):** added the `required` column and `?all=` parameter (CHG-002), the
`/api/courses` list with counts, the link endpoint, and the 404 code is now `COURSE_NOT_FOUND`
(the draft said `NOT_FOUND`) so the UI can tell an unknown course from an unknown route.
