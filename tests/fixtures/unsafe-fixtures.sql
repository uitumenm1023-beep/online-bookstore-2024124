-- TEST-ONLY data for the negative-control databases: books 1-20 with stock 1 (one per trial).
INSERT INTO categories (id, name) VALUES (1, 'Fixtures');
INSERT INTO customers (id, demo_identifier) VALUES (1, 'demo-a'), (2, 'demo-b');
INSERT INTO books (id, category_id, title, author, description, price_cents, stock) VALUES
  (1, 1, 'Unsafe Fixture 01', 'Test Fixture', NULL, 1000, 1),
  (2, 1, 'Unsafe Fixture 02', 'Test Fixture', NULL, 1000, 1),
  (3, 1, 'Unsafe Fixture 03', 'Test Fixture', NULL, 1000, 1),
  (4, 1, 'Unsafe Fixture 04', 'Test Fixture', NULL, 1000, 1),
  (5, 1, 'Unsafe Fixture 05', 'Test Fixture', NULL, 1000, 1),
  (6, 1, 'Unsafe Fixture 06', 'Test Fixture', NULL, 1000, 1),
  (7, 1, 'Unsafe Fixture 07', 'Test Fixture', NULL, 1000, 1),
  (8, 1, 'Unsafe Fixture 08', 'Test Fixture', NULL, 1000, 1),
  (9, 1, 'Unsafe Fixture 09', 'Test Fixture', NULL, 1000, 1),
  (10, 1, 'Unsafe Fixture 10', 'Test Fixture', NULL, 1000, 1),
  (11, 1, 'Unsafe Fixture 11', 'Test Fixture', NULL, 1000, 1),
  (12, 1, 'Unsafe Fixture 12', 'Test Fixture', NULL, 1000, 1),
  (13, 1, 'Unsafe Fixture 13', 'Test Fixture', NULL, 1000, 1),
  (14, 1, 'Unsafe Fixture 14', 'Test Fixture', NULL, 1000, 1),
  (15, 1, 'Unsafe Fixture 15', 'Test Fixture', NULL, 1000, 1),
  (16, 1, 'Unsafe Fixture 16', 'Test Fixture', NULL, 1000, 1),
  (17, 1, 'Unsafe Fixture 17', 'Test Fixture', NULL, 1000, 1),
  (18, 1, 'Unsafe Fixture 18', 'Test Fixture', NULL, 1000, 1),
  (19, 1, 'Unsafe Fixture 19', 'Test Fixture', NULL, 1000, 1),
  (20, 1, 'Unsafe Fixture 20', 'Test Fixture', NULL, 1000, 1);
