# Feature 002 — FTS5 search, atomic purchase, inventory and outbox (Core A)

Status: **Approved by Munkhdul Uitumen, 2026-12-03** · Created: 2026-12-03 · Owner: Munkhdul Uitumen (2024124)
Course IDs: CORE-02 (FTS5), CORE-03, CORE-04, CORE-05, CORE-06 (outbox part)

## User stories
- **US-4 (buy):** As a demo customer, I choose a quantity and buy a book, and I see a receipt and the new stock.
- **US-5 (safe last copy):** When two people try to buy the last copy at the same time, only one succeeds.
- **US-6 (safe retry):** If my network fails and I press Retry, I am never charged twice.
- **US-7 (token search):** As a customer, I can search by whole words and word beginnings with FTS5.

## Functional requirements
| ID | Requirement |
|---|---|
| FR-ORDER-01 | `POST /api/orders` takes `{customerId, bookId, qty, requestKey}`. |
| FR-ORDER-02 | The write guard runs first: if `WRITES_ENABLED !== "true"` → 403 `WRITES_DISABLED`, nothing is read or written. |
| FR-ORDER-03 | Validation before any write: `customerId`, `bookId` positive integers; `qty` integer 1–10; `requestKey` 8–64 characters of `A-Z a-z 0-9 - _`. Otherwise 400 `INVALID_INPUT`. |
| FR-ORDER-04 | One D1 `batch()` (one transaction) inserts the order, decreases stock, inserts the order item with the **price read from D1 inside the batch**, and inserts one `order.created` outbox event. Any failing statement rolls back all of them. |
| FR-ORDER-05 | The guarantee comes from constraints inside the batch: `CHECK (stock >= 0)` (no overselling), `UNIQUE (request_key)` (no duplicate order), FKs and `NOT NULL unit_price_cents` (unknown customer/book). |
| FR-ORDER-06 | After a failed batch the Worker diagnoses with parameterized reads in this order: existing order with the key → replay or `IDEMPOTENCY_CONFLICT`; book missing → 404 `BOOK_NOT_FOUND`; customer missing → 404 `CUSTOMER_NOT_FOUND`; `stock < qty` → 409 `INSUFFICIENT_STOCK`; else 500 `INTERNAL_ERROR`. D1 error strings are never parsed or returned. |
| FR-ORDER-07 | Success → 201 receipt `{orderId, bookId, qty, unitPriceCents, totalCents}` read from stored rows. Same key + same payload → 200 with the **stored** receipt (purchase-time price). Same key + different payload → 409 `IDEMPOTENCY_CONFLICT`. |
| FR-ORDER-08 | Every non-2xx response uses `{error:{code,message}}`. |
| FR-FTS-01 | Migration `0002_fts.sql` creates FTS5 table `books_fts(title, author)` with `content='books'`, `content_rowid='id'`, insert/update/delete triggers and a backfill. |
| FR-FTS-02 | `GET /api/books/search?q=…&engine=fts` matches every word of `q` as a word or word-prefix (`databa` finds "Database"), ranked by bm25, max 10. User input is quoted per token, so it is never parsed as FTS syntax. Without `engine` (or with `engine=like`) the approved Lab 1 LIKE search is unchanged; any other `engine` value → 400 `INVALID_INPUT`. |
| FR-UI-04 | Book detail has a purchase form: demo customer, quantity, Buy. Shows pending, receipt and refreshed stock from D1. |
| FR-UI-05 | One request key per purchase intent (`crypto.randomUUID()`), kept for Retry after an ambiguous failure, replaced after success, after `IDEMPOTENCY_CONFLICT`, or when the customer/quantity changes. Error codes are shown distinctly; after `INSUFFICIENT_STOCK` stock is refetched. |

## Acceptance criteria
| AC | Expected outcome |
|---|---|
| AC-ORDER-01 | stock 5, buy 1 → stock 4; one order and one item |
| AC-ORDER-02 | stock 0 → 409; no order created |
| AC-ORDER-03 | two concurrent purchases at stock 1 → one 201, one 409; stock 0 (20 trials) |
| AC-ORDER-04 | same request key and payload twice → same receipt, one order; changed payload → 409 `IDEMPOTENCY_CONFLICT` |
| AC-ORDER-05 | one `order.created` outbox row per successful order |
| AC-ORDER-06 | rejected purchase leaves no order/item/event rows |
| AC-ORDER-07 | invalid quantity, customer or book rejected without mutation |
| AC-ORDER-08 | `WRITES_ENABLED` not `"true"` → 403 `WRITES_DISABLED`; no rows; stock unchanged |
| AC-ORDER-09 | every non-2xx uses the error envelope; stock conflict and key conflict have distinct codes; no SQL/D1 internals in the body |
| AC-FTS-01 | FTS stays in sync after book INSERT, UPDATE (title) and DELETE |
| AC-FTS-02 | `engine=fts`: `databa` (prefix) finds the Database books; `sql step` finds "Learning SQL Step by Step"; FTS syntax characters in input do not cause an error |
| AC-UI-04 | an actual purchase shows the receipt and refreshed stock |
| AC-UI-05 | sold-out shown and stock refetched; ambiguous-failure retry reuses the key; `IDEMPOTENCY_CONFLICT` shown distinctly |

## Clarifications (resolved)
- **Quantity limit:** 1–10 per order (demo store).
- **One book per order** (course common checkout). Multi-book checkout is out of scope.
- **Price:** never taken from the browser. `unit_price_cents` is read from `books` inside the batch.
- **Customers:** synthetic `demo-a` (id 1) and `demo-b` (id 2). No login.
- **Accepted limitation:** if stock is replenished between the failed batch and the diagnosis read, the response can be 500 instead of 409. Integrity is not affected.
- **FTS vs LIKE semantics differ:** LIKE matches any substring (`atab` finds "Database"); FTS matches words and word beginnings only. So FTS is added as an option (`engine=fts`) and the approved Lab 1 behavior stays the default. No CHG needed because AC-SEARCH-01..06 are unchanged.

## Out of scope
Real payments, login, multi-book cart, Queue consumer (Lab 3), order status API (Lab 3), Durable Objects (optional, not used).
