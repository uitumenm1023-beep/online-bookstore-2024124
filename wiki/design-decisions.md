# Design Decisions
Course guidance adopted for Lab 0 (2026-11-28). Student-specific decisions will be added from Lab 1.

## DD-001 — D1 as Source of Truth
D1 is the authoritative relational database. React only displays verified data from Worker APIs. Workers AI must not invent prices or stock.

## DD-002 — Single Main Agent
Use the existing OpenClaw `main` agent. Do not create a separate bookstore agent.

## DD-003 — Same-Origin Architecture
React assets and API requests are served through the same Cloudflare Worker (verified: `/`, `/assets/app.js` and `/api/health` all returned 200 on 127.0.0.1:8787).

## DD-004 — Integer Money Representation
Store money as integer cents (`price_cents`).

## DD-005 — Individual Extension: University Textbook Store
Proposed M:N `courses` ↔ `books` via junction table `course_books` with composite PK. Source: `docs/proposal.md`. Status: draft, not approved.

## DD-006 — Six-table core schema in 3NF (Lab 1, 2026-12-01)
categories, books, customers, orders, order_items (junction, composite PK), order_events (outbox).
orders ↔ books is M:N through order_items. Source: `specs/001-catalog-search/data-model.md`, `migrations/0001_initial.sql`.

## DD-007 — Constraints enforce integrity in the database
`CHECK (stock >= 0)`, `CHECK (quantity > 0)`, `UNIQUE (request_key)`, FKs with RESTRICT/CASCADE.
Verified: each violation fails in local D1 (`evidence/sql/constraints.txt`).

## DD-008 — Historical price in order_items
`order_items.unit_price_cents` stores the price at purchase time, so old receipts stay correct after a price change. It is a separate fact, not redundant with `books.price_cents`.

## DD-009 — Keyword search = escaped, case-insensitive LIKE on title or author
`lower(col) LIKE ?1 ESCAPE '\'`, sorted by title then id, max 10, 1–100 characters. The leading `%` means a full index scan, not a seek (query plan in `evidence/sql/constraints.txt`). FTS5 comes in Lab 2.

## DD-010 — CHG-001: trim the search query
Case A: `"  database  "` returned no results. Spec changed first (FR/AC-SEARCH-06), then code. Source: `docs/changes.md`.

## DD-011 — Atomic purchase with one D1 batch (Lab 2, 2026-12-03)
INSERT order → UPDATE stock → INSERT item (price read from D1) → INSERT outbox event, in one `batch()`.
The guarantee comes from constraints inside the transaction (`CHECK stock >= 0`, `UNIQUE request_key`, FK, NOT NULL price);
the diagnosis after a rollback only chooses the error code. Source: `specs/002-purchase/plan.md`, `src/routes/orders.ts`.

## DD-012 — Idempotency by request key
The browser makes one `crypto.randomUUID()` per purchase intent and reuses it for Retry. Same key + same payload → stored receipt (200, purchase-time price); different payload → 409 `IDEMPOTENCY_CONFLICT`.

## DD-013 — FTS5 as an option, LIKE stays the default
FTS5 matches words and prefixes; LIKE matches any substring (`atab`). Semantics differ, so FTS is `engine=fts` and the approved Lab 1 search is unchanged. `books_fts` is derived and rebuildable. Consequence: `wrangler d1 export` no longer works → Time Travel for backups (Lab 4).

## DD-014 — Negative control proves the concurrency test can see bugs
A test-only read-then-write worker oversold in 20/20 trials without the CHECK; with the CHECK stock never went negative but 20/20 trials left an orphan order. So: CHECK prevents overselling, the atomic batch prevents partial writes.
