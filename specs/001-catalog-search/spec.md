# Feature 001 — Catalog and Keyword Search

Status: **Approved by Munkhdul Uitumen, 2026-12-01** · Created: 2026-12-01 · Owner: Munkhdul Uitumen (2024124)
Course IDs: CORE-01 (Book Catalog), CORE-02 (Book Search, SQL part)

## User stories
- **US-1 (catalog):** As a customer, I want to see every book with its category, price and stock
  so that I know what I can buy.
- **US-2 (search):** As a customer, I want to search by a word in the title or author so that I can
  find a book quickly.
- **US-3 (detail):** As a customer, I want to open one book and see all of its details.

## Functional requirements
| ID | Requirement |
|---|---|
| FR-CAT-01 | `GET /api/books` returns every book from D1 as `{books:[{id,title,author,priceCents,stock,description?,categoryId}]}`. |
| FR-CAT-02 | `GET /api/categories` returns `{categories:[{id,name}]}`. |
| FR-CAT-03 | `GET /api/books/:id` returns one book; 404 `BOOK_NOT_FOUND` if absent; 400 `INVALID_INPUT` if the ID is not a positive integer. |
| FR-SEARCH-01 | `GET /api/books/search?q=` matches `q` as a literal substring of the title **or** author. |
| FR-SEARCH-02 | Matching is case-insensitive. |
| FR-SEARCH-03 | Results are sorted by title, then id, and contain each book at most once. |
| FR-SEARCH-04 | At most 10 results are returned. |
| FR-SEARCH-05 | A missing or empty `q`, or `q` longer than 100 characters, returns 400 `INVALID_INPUT`. |
| FR-SEARCH-06 | *(CHG-001)* Leading and trailing whitespace in `q` is trimmed before validation and matching. A query that is empty after trimming returns 400 `INVALID_INPUT`. The 100-character limit applies to the trimmed query. |
| FR-SEARCH-07 | *(CHG-003)* Every query of 1–100 characters is answered with the same literal, case-insensitive substring semantics. D1 rejects LIKE patterns longer than 50 bytes, so when `%<escaped q>%` would exceed 50 bytes the Worker matches with `instr(lower(column), ?) > 0` (no pattern, same result set and order). It never returns 500 for a valid query. |
| FR-UI-01 | The React catalog loads books from the API on page load and shows price and stock. |
| FR-UI-02 | The search form sends the query to the Worker; the browser never filters books itself. |
| FR-UI-03 | Loading, empty, error and detail states are visible. |

## Acceptance criteria
| AC | Expected outcome |
|---|---|
| AC-SEARCH-01 | `database` returns the books whose title or author contains "database". |
| AC-SEARCH-02 | `DATABASE` returns the same results. |
| AC-SEARCH-03 | An unmatched query returns an empty list (`200 {books:[]}`). |
| AC-SEARCH-04 | No more than 10 results are returned. |
| AC-SEARCH-05 | An empty query returns HTTP 400. |
| AC-SEARCH-06 | *(CHG-001)* `"  database  "` returns the same results as `database`; a whitespace-only query returns HTTP 400. |
| AC-SEARCH-07 | *(CHG-003)* A valid query longer than 48 bytes (e.g. 49 and 100 characters, or a 55-character sentence) returns 200, never 500, and the same IDs as the equivalent `instr` SQL. |
| AC-UI-01 | The catalog loads real D1 books through the API. |
| AC-UI-02 | Search submits to the Worker; the result IDs match a direct SQL query. |
| AC-UI-03 | Details, empty, error and loading states are visible. |

## Clarifications (resolved)
- **Sort order:** title A–Z, then id (stable for books with the same title).
- **Case folding:** SQLite `lower()` on both sides. Course data is English (ASCII). Non-ASCII letters
  are compared as stored (SQLite `lower()` only folds ASCII); this is accepted for this course.
- **Duplicates:** one row per book, because the query reads only `books` (no JOIN that could repeat rows).
- **Input limits:** 1–100 characters. `%`, `_` and `\` are matched literally (escaped LIKE).
- **Whitespace:** not specified in the first version. Added by **CHG-001** (FR-SEARCH-06 / AC-SEARCH-06)
  after observing that a padded query returned no results. See `docs/changes.md`.
- **D1 LIKE limit:** *(CHG-003, 2026-12-08)* D1 caps LIKE/GLOB patterns at 50 bytes. Found by the Lab 4
  search evaluation (a 55-character query returned 500). FR-SEARCH-07 keeps the 100-character promise.

## Out of scope
FTS5 (Lab 2), semantic search (Lab 3), purchases, accounts, pagination.
