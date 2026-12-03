-- TEST-ONLY negative-control schema: identical to migrations/0001_initial.sql EXCEPT that
-- books.stock has no CHECK (stock >= 0). Instructor-designed fault exercise. Never used by src/.
-- Migration 0001: initial six-table relational schema (spec 001-catalog-search, data-model.md)
-- Money is stored as integer cents. All tables are in 3NF.

-- D1 enforces foreign keys by default.

-- 1. categories: one category classifies many books (1:N)
CREATE TABLE categories (
  id   INTEGER PRIMARY KEY,
  name TEXT    NOT NULL UNIQUE CHECK (length(trim(name)) > 0)
);

-- 2. books: each book belongs to exactly one category
CREATE TABLE books (
  id          INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  title       TEXT    NOT NULL CHECK (length(trim(title)) > 0),
  author      TEXT    NOT NULL CHECK (length(trim(author)) > 0),
  description TEXT,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  stock       INTEGER NOT NULL -- NEGATIVE CONTROL: CHECK (stock >= 0) deliberately removed
);
CREATE INDEX idx_books_category_id ON books(category_id);
CREATE INDEX idx_books_title ON books(title);

-- 3. customers: synthetic demo customers only (no real personal data)
CREATE TABLE customers (
  id              INTEGER PRIMARY KEY,
  demo_identifier TEXT    NOT NULL UNIQUE
);

-- 4. orders: one customer places many orders (1:N); request_key makes a purchase idempotent
CREATE TABLE orders (
  id          INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  request_key TEXT    NOT NULL UNIQUE,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX idx_orders_customer_id ON orders(customer_id);

-- 5. order_items: junction table that resolves orders M:N books.
--    unit_price_cents is the price at purchase time (historical fact, not a copy of books.price_cents).
CREATE TABLE order_items (
  order_id         INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  book_id          INTEGER NOT NULL REFERENCES books(id)  ON DELETE RESTRICT,
  quantity         INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  PRIMARY KEY (order_id, book_id)
);
CREATE INDEX idx_order_items_book_id ON order_items(book_id);

-- 6. order_events: transactional outbox; one order emits events, at most one of each type
CREATE TABLE order_events (
  id           INTEGER PRIMARY KEY,
  order_id     INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  event_type   TEXT    NOT NULL CHECK (event_type IN ('order.created')),
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  published_at TEXT,
  processed_at TEXT,
  UNIQUE (order_id, event_type)
);
