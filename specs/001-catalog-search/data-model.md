# Data model — 001 Catalog and Search

Status: **Approved by Munkhdul Uitumen, 2026-12-01** · Migration: `migrations/0001_initial.sql`

## ERD (six core tables)

```mermaid
erDiagram
    CATEGORIES ||--o{ BOOKS : classifies
    CUSTOMERS  ||--o{ ORDERS : places
    ORDERS     ||--|{ ORDER_ITEMS : contains
    BOOKS      ||--o{ ORDER_ITEMS : "purchased as"
    ORDERS     ||--o{ ORDER_EVENTS : emits

    CATEGORIES { int id PK
                 text name UK }
    BOOKS      { int id PK
                 int category_id FK
                 text title
                 text author
                 text description
                 int price_cents "CHECK >= 0"
                 int stock "CHECK >= 0" }
    CUSTOMERS  { int id PK
                 text demo_identifier UK }
    ORDERS     { int id PK
                 int customer_id FK
                 text request_key UK
                 text created_at }
    ORDER_ITEMS { int order_id PK,FK
                  int book_id PK,FK
                  int quantity "CHECK > 0"
                  int unit_price_cents "CHECK >= 0" }
    ORDER_EVENTS { int id PK
                   int order_id FK
                   text event_type
                   text created_at
                   text published_at
                   text processed_at }
```

## Relationships and cardinality
| Relationship | Type | Why |
|---|---|---|
| categories → books | **1:N** | One category has many books; each book has exactly one category (`books.category_id` FK, NOT NULL). |
| customers → orders | **1:N** | One customer can place many orders; each order belongs to one customer. |
| orders ↔ books | **M:N** | One order can contain many books and one book can appear in many orders. Resolved by the junction table **order_items** with composite PK `(order_id, book_id)`. |
| orders → order_events | **1:N** | One order emits events; `UNIQUE(order_id, event_type)` allows only one `order.created` per order. |

## Constraints
| Constraint | Where | Purpose |
|---|---|---|
| PRIMARY KEY | every table; composite in `order_items` | Unique row identity; one line per book per order. |
| FOREIGN KEY | books.category_id, orders.customer_id, order_items.*, order_events.order_id | No orphan rows (tested: inserting a book with category 999 fails). |
| UNIQUE | categories.name, customers.demo_identifier, orders.request_key, (order_id,event_type) | No duplicate categories; idempotent purchases; one created-event per order. |
| CHECK | `stock >= 0`, `price_cents >= 0`, `quantity > 0`, non-empty names | Stock can never go negative, even if application code has a bug. |
| ON DELETE | RESTRICT for catalog/customers, CASCADE for an order's items/events | Cannot delete a book that was sold; deleting an order removes its own items. |

## Normalization (3NF)
- **1NF:** every column is atomic (one value); no repeating groups (an order's books are rows in `order_items`, not a list column).
- **2NF:** the only composite key is `order_items(order_id, book_id)`. `quantity` and `unit_price_cents` depend on the **whole** key (this book in this order).
- **3NF:** no transitive dependencies. The category name lives only in `categories`, not repeated in `books`, so renaming a category is one update.
- **Historical price:** `order_items.unit_price_cents` is the price **at purchase time**. It is a separate fact from the current `books.price_cents`, so it is not redundant: if the price changes later, old receipts stay correct.

## Money and NULL policy
- Money is integer cents (`2500` = $25.00), so there are no floating-point rounding errors.
- Only `books.description`, `order_events.published_at` and `processed_at` may be NULL.

## Indexes
| Index | Used by |
|---|---|
| `idx_books_category_id` | JOIN books ↔ categories, filter by category |
| `idx_books_title` | ORDER BY title |
| `idx_orders_customer_id`, `idx_order_items_book_id` | FK lookups in Lab 2 |

Search uses `lower(title) LIKE '%q%'`. A leading `%` cannot use a B-tree index for seeking. The real
query plan (`evidence/sql/constraints.txt`) shows `SCAN books USING COVERING INDEX idx_books_title`:
a full scan of the index, not a seek. This is acceptable for 12 books; FTS5 in Lab 2 addresses it.
