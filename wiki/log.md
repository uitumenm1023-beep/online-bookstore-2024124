# Project Log

## 2026-11-28 — Lab 0

### Activities
- Extracted starter ZIP (SHA-256 verified) to `/Users/munkhdul/Projects/online-bookstore-2024124`
- Baseline commit `8096401 chore: import full-stack starter`
- Generated package-lock.json, ran npm ci
- React build, typecheck, unit and UI tests
- Local D1 connectivity check and Worker Health API check
- Spec Kit v1.4.4 initialization
- Proposal draft: University Textbook Store

### Verification Status
Verified locally (see evidence below). Browser screenshot saved. OpenClaw main agent selected the project through Telegram.

### Evidence
- `evidence/setup/tool-versions.txt`
- `evidence/setup/typecheck.txt`, `build.txt`, `test-unit.txt`, `test-ui.txt`
- `evidence/setup/d1-select1.txt`, `health-api.txt`
- `evidence/setup/spec-kit-setup.txt`

### Notes
Wiki pages were filled in with the help of Claude (AI tool), from the evidence files above. Not ingested by OpenClaw yet.
Outstanding questions: Node is v26 but package.json asks for Node 22 (everything still passed).

## 2026-12-01 — Lab 1

### Activities
- Constitution and spec 001 (spec, plan, data-model, tasks) drafted
- `migrations/0001_initial.sql` (6 tables) and `sql/seed.sql` applied to local D1
- JOIN / GROUP BY and constraint checks run
- Catalog, detail and search API; React BookCatalog, BookCard, KeywordSearch, BookDetail
- Unit, UI and integration tests
- CHG-001 (Case A): observed, spec changed, code fixed, regression tests added
- 004 University Textbook Store draft spec and ERD

### Verification Status
Verified locally: 34 tests pass, typecheck passes, browser search checked.
Approved by the student on 2026-12-01: constitution, 001 spec/plan/data-model/tasks, CHG-001 (approved after implementation).

### Evidence
- `evidence/sql/*.txt`, `evidence/tests/*.txt`

### Notes
Drafted with the help of Claude Code (AI tool). Not ingested by OpenClaw yet.

## 2026-12-03 — Lab 2 (Core A)

### Activities
- 002 spec/plan/data-model/tasks committed before code
- `migrations/0002_fts.sql` (FTS5 + triggers + rebuild)
- `POST /api/orders` atomic batch, idempotent replay, diagnosis; FTS `engine=fts`
- React PurchaseForm + OrderReceipt
- Multi-Worker test runner; order, FTS, 20-trial concurrency and negative-control tests

### Verification Status
Verified locally: 78 tests pass; concurrency 20/20; negative control oversold 20/20 without CHECK.

### Evidence
- `evidence/tests/lab2-*.txt`, `evidence/sql/migration-0002-apply.txt`, `evidence/sql/lab2-order-rows.txt`

### Notes
Drafted with the help of Claude Code (AI tool). Not ingested by OpenClaw yet.

## [2026-12-08] lab3-lab4 | Core B, textbook extension, deployment
### Summary
Queue + inbox, semantic search, RAG, textbook extension, remote D1 and read-only deployment; search evaluation found CHG-003.
### Changes
- migrations 0003 (processed_events, sales_daily) and 0004 (courses, course_books)
- events service, status, semantic, recommendations, courses routes; React panels
- unit tests on node:sqlite with real migrations; integration tests with local Queue and fake AI
- CHG-002 (required/optional), CHG-003 (LIKE 50-byte limit)
### Verification Status
Verified locally: 138 tests pass. Deployed smoke 22/22 (read-only, 403 on purchase).
### Evidence
- `evidence/tests/lab3-*.txt`, `evidence/tests/chg-003-*.txt`, `evidence/deployments/*`, `evidence/sql/vectorize-*`, `evidence/browser/lab3-*.jpg`
### Notes
Drafted with the help of Claude Code (AI tool). Specs/CHGs await student approval.

