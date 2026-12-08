-- Seed data (synthetic only) from sql/books.sample.json.
-- Stable IDs; ON CONFLICT DO NOTHING keeps existing rows (and current stock) when the seed is run again.

INSERT INTO categories (id, name) VALUES
  (1, 'Databases'),
  (2, 'Programming'),
  (3, 'AI'),
  (4, 'Software Engineering')
ON CONFLICT(id) DO NOTHING;

INSERT INTO customers (id, demo_identifier) VALUES
  (1, 'demo-a'),
  (2, 'demo-b')
ON CONFLICT(id) DO NOTHING;

INSERT INTO books (id, category_id, title, author, description, price_cents, stock) VALUES
  (1, 1, 'Database Fundamentals', 'Alex Example', 'Relational models and beginner SQL', 2500, 5),
  (2, 1, 'Practical Database Indexing', 'Mira Sample', 'B-tree indexes and query plans', 3200, 1),
  (3, 1, 'Transactions and Data Integrity', 'Sam Demo', 'Atomicity, rollback and concurrency', 2900, 0),
  (4, 2, 'TypeScript for Beginners', 'Lee Example', 'Types and functions for web developers', 1800, 6),
  (5, 2, 'React in Practice', 'Nora Sample', 'Components, state and browser forms', 2700, 4),
  (6, 3, 'Meaning-Based Search', 'Kai Demo', 'Embeddings and semantic retrieval', 3400, 3),
  (7, 3, 'Grounded AI Systems', 'Dana Example', 'Retrieval augmented generation and source evidence', 3100, 2),
  (8, 4, 'Reliable Software Delivery', 'Alex Example', 'Testing, CI and deployment', 2400, 5),
  (9, 1, 'Learning SQL Step by Step', 'Nora Sample', 'Queries, joins and aggregation', 2100, 8),
  (10, 1, 'Database Design Workbook', 'Lee Example', 'Normalization and keys', 2300, 3),
  (11, 4, 'Event-Driven Applications', 'Mira Sample', 'Queues and asynchronous processing', 2800, 4),
  (12, 1, 'Full-Text Search Basics', 'Sam Demo', 'Token search and FTS indexes', 2600, 2)
ON CONFLICT(id) DO NOTHING;

-- Individual extension (migration 0004): synthetic courses and their textbooks.
INSERT INTO courses (id, code, name) VALUES
  (1, 'CS204', 'Database Systems'),
  (2, 'DS210', 'Introduction to Data Science'),
  (3, 'SE310', 'Software Engineering Practice'),
  (4, 'AI330', 'Applied AI and Search'),
  (5, 'CS999', 'Independent Study (no textbooks yet)')
ON CONFLICT(id) DO NOTHING;

-- Learning SQL Step by Step (9) is used by CS204 and DS210: one book, many courses (M:N).
INSERT INTO course_books (course_id, book_id, required) VALUES
  (1, 1, 1), (1, 9, 1), (1, 10, 1), (1, 2, 0), (1, 3, 0),
  (2, 9, 1), (2, 6, 0),
  (3, 8, 1), (3, 4, 1), (3, 11, 0),
  (4, 6, 1), (4, 7, 1), (4, 12, 1)
ON CONFLICT(course_id, book_id) DO NOTHING;
