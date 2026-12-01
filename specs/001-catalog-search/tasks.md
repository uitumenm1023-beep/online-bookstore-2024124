# Tasks — 001 Catalog and Keyword Search

Status: **Approved by Munkhdul Uitumen, 2026-12-01**

| ID | Task | Files | ACs | Done |
|---|---|---|---|---|
| T001 | Write six-table migration with PK/FK/UNIQUE/CHECK and indexes | migrations/0001_initial.sql | — | [x] |
| T002 | Write idempotent seed from books.sample.json | sql/seed.sql | — | [x] |
| T003 | Apply migration + seed locally; run JOIN and GROUP BY; test constraints | evidence/sql/ | — | [x] |
| T004 | Implement categories, list, detail and search routes | src/routes/catalog.ts, src/index.ts | AC-SEARCH-01..05 | [x] |
| T005 | Typed, shape-checked API helpers | client/api.ts | AC-UI-01..03 | [x] |
| T006 | BookCatalog, BookCard, KeywordSearch, BookDetail | client/components/, client/App.tsx | AC-UI-01..03 | [x] |
| T007 | Unit tests for validation and LIKE escaping | tests/unit/search.test.ts | AC-SEARCH-05 | [x] |
| T008 | UI tests | tests/ui/catalog.test.tsx | AC-UI-01..03 | [x] |
| T009 | Integration tests against seeded local D1 | tests/integration/catalog.test.ts, scripts/test-integration.mjs | AC-SEARCH-01..05, AC-UI-01 | [x] |
| T010 | Browser check: search "database", inspect network request, compare IDs with SQL | evidence/sql/search-direct-sql.txt | AC-UI-02 | [x] |
| T011 | CHG-001 whitespace exercise | docs/changes.md, spec.md | AC-SEARCH-06 | see CHG-001 |
