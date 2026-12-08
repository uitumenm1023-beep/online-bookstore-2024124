# scripts/vectorize

Book embedding indexer (spec 003, FR-SEM-01). See the header of `index-books.mjs`.

- `dev` reads the **local** D1 and writes the `bookstore-2024124-books-dev` index.
- `demo` reads the **remote** D1 and writes the `bookstore-2024124-books-demo` index.
- Vector ID = `String(books.id)`, embedding model `@cf/baai/bge-small-en-v1.5` (384 dimensions, cosine).
- No price or stock is stored in Vectorize. The API always re-reads books from D1.
- When a book is deleted, run with `--delete <ids>`. Until then the API filters the stale ID (AC-SEM-02).
