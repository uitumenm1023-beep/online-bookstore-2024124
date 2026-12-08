# Feature 004 — University Textbook Store (individual extension)

Status: **Proposed 2026-12-08 — awaiting student approval** (draft from Lab 1, 2026-12-01; implemented after `core-a`)
Source: `docs/proposal.md` (Review 1). Owner: Munkhdul Uitumen (2024124)

## Problem
Students often do not know which textbooks a course requires, so they buy the wrong books.

## User story
As a student, I select my course and see its required textbooks (and, if I want, the optional reading),
with real price and stock, so that I can buy the correct books.

## New entities and relationship (`migrations/0004_textbooks.sql`)
| Table | Columns | Constraints |
|---|---|---|
| courses | id, code, name | `id` PK; `code` UNIQUE NOT NULL (e.g. `CS204`); `name` NOT NULL; both non-blank CHECKs |
| course_books | course_id, book_id, required | composite PK `(course_id, book_id)`; FK → courses(id) ON DELETE CASCADE; FK → books(id) ON DELETE RESTRICT; `required INTEGER NOT NULL DEFAULT 1 CHECK (required IN (0,1))`; index on `book_id` |

## ERD
```mermaid
erDiagram
    COURSES ||--o{ COURSE_BOOKS : requires
    BOOKS   ||--o{ COURSE_BOOKS : "used in"
    CATEGORIES ||--o{ BOOKS : classifies
    COURSES { int id PK
              text code UK
              text name }
    COURSE_BOOKS { int course_id PK,FK
                   int book_id PK,FK
                   int required }
    BOOKS { int id PK
            int category_id FK
            text title
            int price_cents
            int stock }
```

**Why M:N?** One course needs many books (CS204 → *Database Fundamentals*, *Learning SQL Step by Step*,
*Database Design Workbook*), and one book is used by many courses (*Learning SQL Step by Step* is in CS204
**and** DS210). A foreign key column on either side can hold only one value, so the junction table
`course_books` stores one row per (course, book) pair. Its composite primary key stops the same book
being linked to the same course twice.

**Why is `required` on `course_books`, not on `books`?** "Required" is a fact about the *pair*: book 9 can be
required in CS204 and optional somewhere else. It depends on the whole key `(course_id, book_id)`, so it
belongs in the junction table (3NF). It does **not** depend on `books.category_id`: a course is not a category.

## Functional requirements
| ID | Requirement |
|---|---|
| FR-EXT-01 | `GET /api/courses` → `{courses:[{id, code, name, bookCount, requiredCount}]}` ordered by code, using `LEFT JOIN … GROUP BY` so courses with no books appear with 0. |
| FR-EXT-02 | `GET /api/courses/:id/books` → `{course, all, books:[{…book, required}]}`. Default: only `required = 1` (CHG-002). `?all=true` returns required and optional; `?all=false` = default; any other value → 400 `INVALID_INPUT`. Books are ordered required first, then title. Unknown course → 404 `COURSE_NOT_FOUND`. |
| FR-EXT-03 | `POST /api/courses/:id/books {bookId, required?}` (write-guarded) → 201 `{courseId, bookId, required}`. Duplicate link → 409 `DUPLICATE_LINK`; unknown course → 404 `COURSE_NOT_FOUND`; unknown book → 404 `BOOK_NOT_FOUND`; bad body → 400. The PK decides duplicates; the Worker diagnoses with reads after a failed insert (never parses D1 errors). |
| FR-EXT-04 | React `TextbookPanel`: course dropdown → textbook list (loading, empty, error states), "Include optional reading" checkbox, each card opens the normal book detail (and purchase form). |

## Acceptance criteria
| AC | Given / when | Expected |
|---|---|---|
| AC-EXT-01 | course CS204 is selected with `all=true` | its five linked books (1, 2, 3, 9, 10): one course, many books |
| AC-EXT-02 | book 9 | linked to CS204 and DS210 and shown in both lists: one book, many courses |
| AC-EXT-03 | the same course–book link is inserted again | rejected by the composite PK (SQL) and 409 `DUPLICATE_LINK` (API); still one row |
| AC-EXT-04 | `GET /api/courses/1/books` | exactly the linked required books (1, 9, 10), same IDs as direct SQL, current D1 price/stock |
| AC-EXT-05 | `GET /api/courses/999/books`; course CS999 with no links | 404 `COURSE_NOT_FOUND`; `200 {books:[]}` and an empty state in the UI |
| AC-EXT-06 | (CHG-002) default request vs `?all=true` | default = required only; `all=true` adds optional books |

## SQL
```sql
SELECT b.id, b.title, b.author, b.price_cents, b.stock, cb.required
FROM course_books cb
JOIN books b ON b.id = cb.book_id
WHERE cb.course_id = ?1 AND (?2 = 1 OR cb.required = 1)
ORDER BY cb.required DESC, b.title, b.id;
```

## Out of scope
Real university systems, student login, real personal data, real payments, editing or deleting courses in the UI.
