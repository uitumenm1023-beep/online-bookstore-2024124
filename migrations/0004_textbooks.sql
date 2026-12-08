-- Migration 0004: University Textbook Store (individual extension, spec 004-university-textbook-store).
-- courses M:N books, resolved by the junction table course_books.

CREATE TABLE courses (
  id   INTEGER PRIMARY KEY,
  code TEXT    NOT NULL UNIQUE CHECK (length(trim(code)) > 0),   -- e.g. CS204
  name TEXT    NOT NULL CHECK (length(trim(name)) > 0)
);

-- One row per (course, book) link. The composite PK rejects the same link twice (AC-EXT-03).
-- required: 1 = required textbook, 0 = optional/recommended reading (CHG-002, AC-EXT-06).
CREATE TABLE course_books (
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  book_id   INTEGER NOT NULL REFERENCES books(id)   ON DELETE RESTRICT,
  required  INTEGER NOT NULL DEFAULT 1 CHECK (required IN (0, 1)),
  PRIMARY KEY (course_id, book_id)
);
-- The PK index serves "books of a course"; this index serves "courses that use a book".
CREATE INDEX idx_course_books_book_id ON course_books(book_id);
