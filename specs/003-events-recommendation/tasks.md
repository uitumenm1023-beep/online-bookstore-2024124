# Tasks — 003 Core B

Status: **Proposed 2026-12-08 — awaiting student approval**

| ID | Task | Files | ACs | Done |
|---|---|---|---|---|
| T301 | Migration: processed_events, sales_daily, partial index | migrations/0003_events.sql | AC-EVT-02 | [x] |
| T302 | Publish after commit, drain, inbox consumer, queue/scheduled handlers | src/services/events.ts, src/routes/orders.ts, src/index.ts | AC-EVT-01..04 | [x] |
| T303 | Scoped status endpoint | src/routes/status.ts | AC-EVT-05 | [x] |
| T304 | Resources + bindings (Queue, 2 Vectorize, AI, rate limiter, cron); wrangler upgrade | wrangler.jsonc, package.json | — | [x] |
| T305 | AI adapter (real + test fake), indexing script, threshold calibration | src/services/ai.ts, scripts/vectorize/ | AC-SEM-01 | [x] |
| T306 | Semantic search + RAG with D1 hydration and ID validation | src/routes/semantic.ts | AC-SEM-01..02, AC-RAG-01..03 | [x] |
| T307 | Rate limiting before AI calls | src/index.ts | AC-SEC-01 | [x] |
| T308 | React OrderEventStatus, SemanticSearch, RecommendationPanel | client/ | AC-UI-06, AC-UI-07 | [x] |
| T309 | Unit tests on real migrations (node:sqlite) | tests/helpers/sqlite-d1.ts, tests/unit/events.test.ts, tests/unit/semantic.test.ts | all | [x] |
| T310 | Integration tests: real local Queue, cron, status, fake AI, rate limit | scripts/test-integration.mjs, tests/integration/events.test.ts, semantic.test.ts, tests/fixtures/lab3-fixtures.sql | all | [x] |
| T311 | UI tests | tests/ui/lab3.test.tsx | AC-UI-06, AC-UI-07 | [x] |
| T312 | Real-model evidence, traceability, wiki | evidence/, docs/, wiki/ | all | [x] |
