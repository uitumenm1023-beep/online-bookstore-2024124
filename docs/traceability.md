# Traceability matrix

Add extension ACs according to the approved spec. Do not mark PASS until executed.

| AC | Spec | Migration / SQL | Worker / UI | Test / evidence | Last actual result |
|---|---|---|---|---|---|
| AC-SEARCH-01 | specs/001-catalog-search/spec.md | books; search SQL in src/routes/catalog.ts | GET /api/books/search; KeywordSearch | tests/integration/catalog.test.ts; evidence/sql/api-catalog-search.txt | PASS (local, 2026-12-01) |
| AC-SEARCH-02 | specs/001-catalog-search/spec.md | lower() LIKE | GET /api/books/search | tests/integration/catalog.test.ts | PASS (local, 2026-12-01) |
| AC-SEARCH-03 | specs/001-catalog-search/spec.md | — | GET /api/books/search; BookCatalog empty state | tests/integration/catalog.test.ts; tests/ui/catalog.test.tsx | PASS (local, 2026-12-01) |
| AC-SEARCH-04 | specs/001-catalog-search/spec.md | LIMIT ?2 (10) | GET /api/books/search | tests/integration/catalog.test.ts (q=a matches all 12 → 10 returned) | PASS (local, 2026-12-01) |
| AC-SEARCH-05 | specs/001-catalog-search/spec.md | — | parseSearchQuery → 400 INVALID_INPUT | tests/unit/search.test.ts; tests/integration/catalog.test.ts | PASS (local, 2026-12-01) |
| AC-SEARCH-06 | specs/001-catalog-search/spec.md (CHG-001) | — | parseSearchQuery trim | tests/unit/search.test.ts; tests/integration/catalog.test.ts; evidence/tests/chg-001-before.txt, chg-001-after.txt | PASS (local, 2026-12-01) |
| AC-ORDER-01 | | | | | Not run |
| AC-ORDER-02 | | | | | Not run |
| AC-ORDER-03 | | | | | Not run |
| AC-ORDER-04 | | | | | Not run |
| AC-ORDER-05 | | | | | Not run |
| AC-ORDER-06 | | | | | Not run |
| AC-ORDER-07 | | | | | Not run |
| AC-ORDER-08 | | | | | Not run |
| AC-ORDER-09 | | | | | Not run |
| AC-UI-01 | specs/001-catalog-search/spec.md | migrations/0001_initial.sql; sql/seed.sql | GET /api/books; BookCatalog/BookCard | tests/ui/catalog.test.tsx; tests/integration/catalog.test.ts | PASS (local, 2026-12-01) |
| AC-UI-02 | specs/001-catalog-search/spec.md | evidence/sql/search-direct-sql.txt | KeywordSearch → /api/books/search | tests/ui/catalog.test.tsx; browser network check 2026-12-01 (IDs 10,1,2 = SQL) | PASS (local, 2026-12-01) |
| AC-UI-03 | specs/001-catalog-search/spec.md | — | BookDetail; loading/empty/error states | tests/ui/catalog.test.tsx | PASS (local, 2026-12-01) |
| AC-UI-04 | | | | | Not run |
| AC-UI-05 | | | | | Not run |
| AC-UI-06 | | | | | Not run |
| AC-UI-07 | | | | | Not run |
| AC-EVT-01 | | | | | Not run |
| AC-EVT-02 | | | | | Not run |
| AC-EVT-03 | | | | | Not run |
| AC-EVT-04 | | | | | Not run |
| AC-EVT-05 | | | | | Not run |
| AC-SEM-01 | | | | | Not run |
| AC-SEM-02 | | | | | Not run |
| AC-RAG-01 | | | | | Not run |
| AC-RAG-02 | | | | | Not run |
| AC-RAG-03 | | | | | Not run |
| AC-SEC-01 | | | | | Not run |
| AC-EXT-01 | | | | | Not run |
| AC-EXT-02 | | | | | Not run |
| AC-EXT-03 | | | | | Not run |
