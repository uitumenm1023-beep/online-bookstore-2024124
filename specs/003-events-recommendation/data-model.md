# Data model — 003 Core B

Status: **Proposed 2026-12-08 — awaiting student approval**

## New: `migrations/0003_events.sql`
```mermaid
erDiagram
    ORDERS ||--o{ ORDER_EVENTS : emits
    ORDER_EVENTS ||--o| PROCESSED_EVENTS : "processed once"
    BOOKS ||--o{ SALES_DAILY : "sold per day"
    PROCESSED_EVENTS { int event_id PK,FK
                       text processed_at }
    SALES_DAILY { text day PK
                  int book_id PK,FK
                  int qty_sold }
```
| Table | Key / constraints | Why |
|---|---|---|
| `processed_events` | `event_id` PK, FK → `order_events(id)` | The consumer **inbox**: the PK is the idempotency key. A second delivery fails here and rolls back the batch. |
| `sales_daily` | PK `(day, book_id)`; FK → `books`; `qty_sold CHECK (>= 0)`; `day` GLOB `YYYY-MM-DD` | The observable effect of processing. |
| index `idx_order_events_unpublished` | partial index on `order_events(id) WHERE published_at IS NULL` | The drain query reads only pending events. |

## Is `sales_daily` a 3NF violation?
It repeats information that can be derived from `orders` + `order_items`. That is a **controlled denormalization**:
it is a projection (read model), never used to decide stock or price, and it can be rebuilt at any time:
```sql
SELECT date(o.created_at) AS day, oi.book_id, SUM(oi.quantity) AS qty_sold
FROM orders o JOIN order_items oi ON oi.order_id = o.id
GROUP BY 1, 2;
```
`tests/unit/events.test.ts` checks that the projection equals this query. The core model stays in 3NF.

## Where the facts live
| Fact | Source of truth | Not stored in |
|---|---|---|
| price, stock, title | D1 `books` | Vectorize, React state, model output |
| "event was processed" | D1 `processed_events` | Queue |
| book similarity | Vectorize (vector ID = book ID) | — (derived, rebuildable with `npm run index:dev` / `index:demo`) |
