# Plan — 001 Catalog and Keyword Search

Status: **Approved by Munkhdul Uitumen, 2026-12-01** · Spec: `spec.md` · Data model: `data-model.md`

## Architecture
```
Browser (React, client/)  →  fetch /api/*  →  Worker (src/index.ts → src/routes/catalog.ts)  →  D1 (bookstore-db)
```
- React only displays what the API returns. Search runs in SQL on the Worker.
- Every query is a prepared statement with bound parameters.

## Database
- `migrations/0001_initial.sql`: six tables, constraints and indexes (see data-model.md).
- `sql/seed.sql`: 4 categories, 2 demo customers, 12 books from `sql/books.sample.json`;
  `ON CONFLICT(id) DO NOTHING` so a re-run keeps current stock.
- `sql/queries/lab1-join-groupby.sql`: JOIN (books + category) and GROUP BY (books per category).

## API
| Route | SQL |
|---|---|
| `GET /api/categories` | `SELECT id, name FROM categories ORDER BY name, id` |
| `GET /api/books` | `SELECT … FROM books ORDER BY title, id` |
| `GET /api/books/:id` | `SELECT … FROM books WHERE id = ?` |
| `GET /api/books/search?q=` | `… WHERE lower(title) LIKE ?1 ESCAPE '\' OR lower(author) LIKE ?1 ESCAPE '\' ORDER BY title, id LIMIT ?2` |

Exact paths (`/search`, `/semantic`) are matched before `/:id`.

## React components
| Component | Role |
|---|---|
| `App` | Loads categories and books, holds search and detail state |
| `BookCatalog` / `BookCard` | List with price, stock and category; loading/empty/error states |
| `KeywordSearch` | Controlled form; input disabled while a search is pending |
| `BookDetail` | Shows one book from `GET /api/books/:id` |

`client/api.ts` checks the runtime shape of every response before it is rendered.

## Tests
- Unit: query validation, LIKE escaping, row mapping.
- UI (jsdom, fixture responses): AC-UI-01..03.
- Integration (real local Worker + isolated seeded D1): AC-SEARCH-01..05, catalog and detail.
