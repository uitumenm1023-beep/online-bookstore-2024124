-- Migration 0003: Queue consumer side of the outbox (spec 003-events-recommendation, FR-EVT-03/04).
-- processed_events is the consumer "inbox": one row per event that was fully processed.
-- Its PRIMARY KEY makes a second delivery of the same event fail inside the same batch,
-- so the sales_daily update of a duplicate is rolled back (at-least-once delivery, effect once).
CREATE TABLE processed_events (
  event_id     INTEGER PRIMARY KEY REFERENCES order_events(id) ON DELETE CASCADE,
  processed_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- sales_daily is a materialized read model (projection) derived from order_items.
-- Controlled denormalization: it can be rebuilt at any time from authoritative rows with
--   SELECT date(o.created_at), oi.book_id, SUM(oi.quantity) FROM orders o JOIN order_items oi ... GROUP BY 1, 2
-- It is never used to decide stock or prices.
CREATE TABLE sales_daily (
  day      TEXT    NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  book_id  INTEGER NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
  qty_sold INTEGER NOT NULL CHECK (qty_sold >= 0),
  PRIMARY KEY (day, book_id)
);

-- The scheduled drain looks for unpublished events oldest first.
CREATE INDEX idx_order_events_unpublished ON order_events(id) WHERE published_at IS NULL;
