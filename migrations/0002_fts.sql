-- Migration 0002: FTS5 full-text index over books (spec 002, FR-FTS-01).
-- books_fts is a derived index: it stores no facts of its own and can be rebuilt from books.
-- NOTE: D1 cannot `wrangler d1 export` a database containing a virtual table (see specs/002-purchase/data-model.md).

CREATE VIRTUAL TABLE books_fts USING fts5(
  title,
  author,
  content = 'books',
  content_rowid = 'id'
);

-- Keep the index in sync with books.
CREATE TRIGGER books_fts_after_insert AFTER INSERT ON books BEGIN
  INSERT INTO books_fts (rowid, title, author) VALUES (new.id, new.title, new.author);
END;

CREATE TRIGGER books_fts_after_delete AFTER DELETE ON books BEGIN
  INSERT INTO books_fts (books_fts, rowid, title, author) VALUES ('delete', old.id, old.title, old.author);
END;

-- Only title/author changes touch the index; stock updates from purchases do not.
CREATE TRIGGER books_fts_after_update AFTER UPDATE OF title, author ON books BEGIN
  INSERT INTO books_fts (books_fts, rowid, title, author) VALUES ('delete', old.id, old.title, old.author);
  INSERT INTO books_fts (rowid, title, author) VALUES (new.id, new.title, new.author);
END;

-- Backfill rows that already exist.
INSERT INTO books_fts (books_fts) VALUES ('rebuild');
