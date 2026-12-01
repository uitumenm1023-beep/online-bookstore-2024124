# Feature 004 — University Textbook Store (individual extension)

Status: **DRAFT — not approved, not implemented.** Implementation is planned for Lab 3 after core-a.
Source: `docs/proposal.md` (Review 1). Owner: Munkhdul Uitumen (2024124)

## Problem
Students often do not know which textbooks a course requires, so they buy the wrong books.

## User story
As a student, I want to select a course and see its required textbooks so that I can buy the correct books.

## New entities and relationship
| Table | Columns | Constraints |
|---|---|---|
| courses | id, code, name | `id` PK; `code` UNIQUE NOT NULL (e.g. `CS204`); `name` NOT NULL |
| course_books | course_id, book_id | composite PK `(course_id, book_id)`; FK → courses(id) ON DELETE CASCADE; FK → books(id) ON DELETE RESTRICT |

## Draft ERD

```mermaid
erDiagram
    COURSES ||--o{ COURSE_BOOKS : requires
    BOOKS   ||--o{ COURSE_BOOKS : "used in"
    CATEGORIES ||--o{ BOOKS : classifies

    COURSES { int id PK
              text code UK
              text name }
    COURSE_BOOKS { int course_id PK,FK
                   int book_id PK,FK }
    BOOKS { int id PK
            int category_id FK
            text title
            int price_cents
            int stock }
```

**Why M:N?** One course can require many books (Databases course → *Database Fundamentals*,
*Learning SQL Step by Step*), and one book can be required by many courses (*Learning SQL* is used
by both a Databases course and a Data Science course). A plain FK column on either side cannot store
that, so the junction table `course_books` holds one row per (course, book) pair. Its composite
primary key stops the same book being linked to the same course twice.

## Draft acceptance criteria
| AC | Given / when | Expected |
|---|---|---|
| AC-EXT-01 | A course is linked to two books and the customer selects it | Exactly those two books are shown (title, author, price, stock from D1) |
| AC-EXT-02 | The same course–book link is inserted again | D1 rejects it (PRIMARY KEY constraint) |
| AC-EXT-03 | `GET /api/courses/999/books` for an unknown course | HTTP 404 `NOT_FOUND` |
| AC-EXT-04 | A course with no linked books | `200 {books: []}` and an empty state in the UI |

## Draft SQL
```sql
SELECT b.id, b.title, b.author, b.price_cents, b.stock
FROM course_books cb
JOIN books b ON b.id = cb.book_id
WHERE cb.course_id = ?
ORDER BY b.title, b.id;
```

## Draft API and UI
- `GET /api/courses` → `{courses:[{id,code,name}]}`
- `GET /api/courses/:id/books` → `{course, books:[...]}`; 404 for an unknown course
- React `ExtensionPanel`: course dropdown → required textbook list with loading/empty/error states

## Out of scope
Real university systems, student login, real personal data, real payments.
