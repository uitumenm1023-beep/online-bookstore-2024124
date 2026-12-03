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
| AC-ORDER-01 | specs/002-purchase/spec.md | 0001 CHECK/FK; batch in src/routes/orders.ts | POST /api/orders | tests/integration/orders.test.ts; evidence/sql/lab2-order-rows.txt | PASS (local, 2026-12-03) |
| AC-ORDER-02 | specs/002-purchase/spec.md | CHECK (stock >= 0) | POST /api/orders → 409 | tests/integration/orders.test.ts | PASS (local, 2026-12-03) |
| AC-ORDER-03 | specs/002-purchase/spec.md | CHECK (stock >= 0) inside batch | POST /api/orders | tests/concurrency/purchase.test.ts (20/20); negative control tests/concurrency/negative-control.test.ts; evidence/tests/lab2-integration.txt | PASS (local, 2026-12-03) |
| AC-ORDER-04 | specs/002-purchase/spec.md | UNIQUE (request_key) | replay / IDEMPOTENCY_CONFLICT | tests/integration/orders.test.ts (incl. same-key race, price snapshot) | PASS (local, 2026-12-03) |
| AC-ORDER-05 | specs/002-purchase/spec.md | order_events UNIQUE(order_id,event_type) | batch statement 4 | tests/integration/orders.test.ts; tests/concurrency/purchase.test.ts | PASS (local, 2026-12-03) |
| AC-ORDER-06 | specs/002-purchase/spec.md | atomic batch | diagnosis after rollback | tests/integration/orders.test.ts | PASS (local, 2026-12-03) |
| AC-ORDER-07 | specs/002-purchase/spec.md | FK, NOT NULL price | parsePurchase + diagnosis | tests/unit/orders.test.ts; tests/integration/orders.test.ts | PASS (local, 2026-12-03) |
| AC-ORDER-08 | specs/002-purchase/spec.md | — | write guard src/index.ts | tests/integration/orders.test.ts (readonly Worker) | PASS (local, 2026-12-03) |
| AC-ORDER-09 | specs/002-purchase/spec.md | — | apiError envelope | tests/integration/orders.test.ts | PASS (local, 2026-12-03) |
| AC-UI-01 | specs/001-catalog-search/spec.md | migrations/0001_initial.sql; sql/seed.sql | GET /api/books; BookCatalog/BookCard | tests/ui/catalog.test.tsx; tests/integration/catalog.test.ts | PASS (local, 2026-12-01) |
| AC-UI-02 | specs/001-catalog-search/spec.md | evidence/sql/search-direct-sql.txt | KeywordSearch → /api/books/search | tests/ui/catalog.test.tsx; browser network check 2026-12-01 (IDs 10,1,2 = SQL) | PASS (local, 2026-12-01) |
| AC-UI-03 | specs/001-catalog-search/spec.md | — | BookDetail; loading/empty/error states | tests/ui/catalog.test.tsx | PASS (local, 2026-12-01) |
| AC-UI-04 | specs/002-purchase/spec.md | — | PurchaseForm, OrderReceipt | tests/ui/purchase.test.tsx; browser purchase 2026-12-03 (201, stock 4→3) | PASS (local, 2026-12-03) |
| AC-UI-05 | specs/002-purchase/spec.md | — | PurchaseForm request-key handling | tests/ui/purchase.test.tsx | PASS (local, 2026-12-03) |
| AC-UI-06 | | | | | Not run |
| AC-UI-07 | | | | | Not run |
| AC-FTS-01 | specs/002-purchase/spec.md | migrations/0002_fts.sql triggers | — | tests/integration/fts.test.ts | PASS (local, 2026-12-03) |
| AC-FTS-02 | specs/002-purchase/spec.md | books_fts MATCH | GET /api/books/search?engine=fts | tests/integration/fts.test.ts; tests/unit/orders.test.ts | PASS (local, 2026-12-03) |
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
