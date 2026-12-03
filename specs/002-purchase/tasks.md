# Tasks — 002 Core A

Status: **Approved by Munkhdul Uitumen, 2026-12-03**

| ID | Task | Files | ACs | Done |
|---|---|---|---|---|
| T201 | FTS5 migration, triggers, backfill | migrations/0002_fts.sql | AC-FTS-01 | [x] |
| T202 | FTS query builder and `engine=fts` search | src/routes/catalog.ts | AC-FTS-02 | [x] |
| T203 | Purchase validation, batch, receipt, replay, diagnosis | src/routes/orders.ts, src/index.ts | AC-ORDER-01..09 | [x] |
| T204 | PurchaseForm and OrderReceipt with request-key handling | client/components/, client/api.ts, client/App.tsx | AC-UI-04, AC-UI-05 | [x] |
| T205 | Test fixtures and multi-worker integration runner | tests/fixtures/, scripts/test-integration.mjs | — | [x] |
| T206 | Order integration tests with direct D1 checks | tests/integration/orders.test.ts | AC-ORDER-01..09 | [x] |
| T207 | FTS sync and search tests | tests/integration/fts.test.ts | AC-FTS-01..02 | [x] |
| T208 | 20-trial concurrency test | tests/concurrency/purchase.test.ts | AC-ORDER-03 | [x] |
| T209 | Negative control: unsafe worker without and with CHECK | tests/concurrency/unsafe-worker.ts, tests/fixtures/ | AC-ORDER-03 (detection power) | [x] |
| T210 | UI tests for purchase states | tests/ui/purchase.test.tsx | AC-UI-04, AC-UI-05 | [x] |
| T211 | Browser purchase check, evidence, wiki, converge, `core-a` tag | evidence/, wiki/ | all | [x] |
