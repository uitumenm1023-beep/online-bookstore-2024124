# Plan — 002 Core A

Status: **Approved by Munkhdul Uitumen, 2026-12-03** · Spec: `spec.md` · Data model: `data-model.md`

## Purchase flow (`src/routes/orders.ts`)
```
POST /api/orders
  1. write guard (src/index.ts)            → 403 WRITES_DISABLED
  2. parse + validate body                 → 400 INVALID_INPUT
  3. SELECT order by request_key           → found: same payload → 200 stored receipt; else 409 IDEMPOTENCY_CONFLICT
  4. DB.batch([                            ← one transaction
       INSERT orders (customer_id, request_key)                  -- FK customers, UNIQUE request_key
       UPDATE books SET stock = stock - qty WHERE id = bookId    -- CHECK stock >= 0
       INSERT order_items SELECT … (SELECT price_cents FROM books WHERE id = bookId)  -- NOT NULL price, FK book
       INSERT order_events (order_id, 'order.created')           -- UNIQUE(order_id, event_type)
     ])
  5. success → read stored receipt         → 201
  6. failure → diagnose (key, book, customer, stock) → 200/409/404/409/500
```
Step 3 is an optimisation for normal retries. The race where two requests with the same key both pass
step 3 is handled by `UNIQUE(request_key)` in step 4 and the diagnosis in step 6.

A zero-row UPDATE (unknown book) is not an error by itself. The batch still fails because the
order-item price subquery returns NULL into `unit_price_cents NOT NULL`.

## FTS5 (`migrations/0002_fts.sql`, `src/routes/catalog.ts`)
- External-content FTS5 table `books_fts(title, author)` over `books`, rowid = `books.id`.
- Triggers: `AFTER INSERT`, `AFTER DELETE`, `AFTER UPDATE OF title, author` (stock updates from
  purchases do not touch the index).
- Backfill: `INSERT INTO books_fts(books_fts) VALUES('rebuild')`.
- Query builder: split the trimmed query on whitespace, wrap each token in double quotes (doubling any
  `"`), add `*` for prefix match, join with spaces (implicit AND). Bound with `MATCH ?`.

## React
- `PurchaseForm` (inside `BookDetail`): customer select, quantity input, Buy / Retry, pending state.
- `OrderReceipt`: order id, book, quantity, unit price, total.
- After success or `INSUFFICIENT_STOCK`: refetch the book and the catalog from the API.

## Tests and evidence
- Integration (writes enabled, isolated D1 with `tests/fixtures/lab2-fixtures.sql`): AC-ORDER-01..09, AC-FTS-01..02.
- Concurrency: 20 trials, each on a fresh stock-1 fixture book, two `Promise.all` POSTs, then direct D1 checks.
- Negative control (test-only worker `tests/concurrency/unsafe-worker.ts`, separate D1 databases):
  unsafe read-then-write against a schema **without** the CHECK, then **with** the CHECK; 20 trials each; real counts recorded.
- Writes-disabled worker: AC-ORDER-08.
