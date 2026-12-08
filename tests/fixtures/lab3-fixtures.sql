-- TEST-ONLY fixtures for the Lab 3 integration tests (write-enabled isolated D1). One book per test,
-- so the sales_daily assertions are not affected by Lab 2 order tests.
INSERT INTO books (id, category_id, title, author, description, price_cents, stock) VALUES
  (4001, 2, 'Event Fixture Consumer', 'Test Fixture', NULL, 1200, 20),
  (4002, 2, 'Event Fixture Drain', 'Test Fixture', NULL, 1200, 20),
  (4003, 2, 'Event Fixture Status', 'Test Fixture', NULL, 1200, 20);
