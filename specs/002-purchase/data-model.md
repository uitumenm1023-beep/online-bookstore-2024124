# Data model — 002 Core A

Status: **Approved by Munkhdul Uitumen, 2026-12-03**

The six core tables from `migrations/0001_initial.sql` are unchanged. Lab 2 uses them as follows.

| Constraint (from 0001) | What it prevents in a purchase |
|---|---|
| `books.stock CHECK (stock >= 0)` | **Overselling the last copy.** The second buyer's `UPDATE … stock - 1` would make stock −1, so the whole batch rolls back. |
| `orders.request_key UNIQUE` | A retried request creating a second order. |
| `orders.customer_id FK → customers` | An order for an unknown customer. |
| `order_items.unit_price_cents NOT NULL`, `book_id FK → books` | An order for an unknown book (price subquery gives NULL). |
| `order_items.quantity CHECK (quantity > 0)` | Zero or negative quantities (also validated before the write). |
| `order_events UNIQUE (order_id, event_type)` | Two `order.created` events for one order. |

## New: `migrations/0002_fts.sql`
```sql
CREATE VIRTUAL TABLE books_fts USING fts5(title, author, content='books', content_rowid='id');
-- triggers keep it in sync with books; 'rebuild' backfills existing rows
```
`books_fts` is a **derived** index. It holds no facts of its own and can be rebuilt from `books` at any time
(`INSERT INTO books_fts(books_fts) VALUES('rebuild')`), so it does not break 3NF.

## Backup consequence
D1 cannot `wrangler d1 export` a database that contains a virtual table such as FTS5. After 0002 is applied:
- for the remote demo database, use **D1 Time Travel** (point-in-time restore);
- or drop `books_fts`, export, then recreate it and run `'rebuild'`.
This is planned for Lab 4.

## Atomicity
D1 `batch()` runs all statements in one transaction. If any statement fails (CHECK, UNIQUE, FK, NOT NULL),
none of the order, stock, item or event changes are kept.
