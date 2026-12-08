# Online Bookstore Project Wiki

## Project Overview
Database Theory and Application Capstone — Online Bookstore (React + TypeScript Worker + Cloudflare D1).
Student: Munkhdul Uitumen (2024124). Repo: https://github.com/uitumenm1023-beep/online-bookstore-2024124

## Knowledge Pages
- [[WIKI-RULES]]
- [[design-decisions]]
- [[test-results-and-lessons]]
- [[log]]

## Project Progress
- Lab 0 — Environment Preparation (done)
- Lab 1 — Spec, schema, catalog and search (done locally, 2026-12-01; specs approved)
- Lab 2 — Core A: FTS5, atomic purchase, concurrency, outbox (done locally, 2026-12-03; 002 spec approved; tag core-a)

## Current Status (2026-11-28)
- Local build, typecheck, unit and UI tests: passed (see [[test-results-and-lessons]]).
- Local D1 `SELECT 1` and Worker Health API: passed.
- Spec Kit v1.4.4 initialized.
- OpenClaw project selection through Telegram: passed (main agent, correct path).
- Remote Cloudflare D1: **Not created** (local only).
- Individual extension: University Textbook Store — proposal draft in `docs/proposal.md`.

## Current Status (2026-12-01)
- Six-table schema migrated and seeded in local D1; JOIN/GROUP BY run.
- Catalog, detail and keyword search API + React UI working locally.
- AC-SEARCH-01..06 and AC-UI-01..03 pass (34 tests). CHG-001 done (Case A).
- 004 University Textbook Store: draft spec + ERD only.
- Remote D1 / deployment: not done.

## Current Status (2026-12-03)
- Purchase API + React purchase form working locally; receipt and refreshed stock.
- AC-ORDER-01..09, AC-FTS-01..02, AC-UI-04..05 pass (78 tests). Concurrency 20/20; negative control detects overselling.
- Outbox rows written; Queue consumer is Lab 3.

## Current Status (2026-12-08)
- Core B: Queue consumer with inbox idempotency, cron/manual outbox drain, scoped order status, semantic search (Vectorize), grounded RAG, rate limit.
- Extension built: University Textbook Store (courses, course_books with required/optional, React panel).
- 138 tests pass (unit 63, UI 21, integration 54). CHG-002 and CHG-003 done.
- Remote D1 created, migrated and seeded; read-only demo deployed: https://bookstore-2024124-demo.uitumenm1023.workers.dev (smoke 22/22).
- Specs 003/004 and CHG-002/003: Approved by Munkhdul Uitumen, 2026-12-08.

