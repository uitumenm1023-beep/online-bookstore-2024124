# Deployment Report

**Target:** https://bookstore-2024124-demo.uitumenm1023.workers.dev — Worker `bookstore-2024124-demo`
(`wrangler deploy --env demo`), deployed 2026-12-08 with student approval (asked in the session, answered "Yes, create and deploy").
Account verified with `wrangler whoami` (student's own account; details not recorded here).
Current version `cf15ed5c-2bf7-426e-b9b1-bfdd48250fc5` = commit `a1c39ba` (CHG-003 fix). First deploy: version
`adb6a89f-…` = commit `0f6c7a7` (`evidence/deployments/deploy-demo.txt`, `deploy-demo-2.txt`).

## Resources (dedicated to this project, created 2026-12-08 — `evidence/deployments/resources-create.txt`)
| Resource | Name | Notes |
|---|---|---|
| D1 | `bookstore-2024124-db` | remote demo DB; local dev uses a local copy with the same ID |
| Vectorize | `bookstore-2024124-books-demo` | 384-dim cosine, indexed from the **remote** D1 (12/12 visible) |
| Vectorize | `bookstore-2024124-books-dev` | used by local dev only, indexed from the **local** D1 |
| Queue | `bookstore-2024124-order-events` | producer + consumer = the demo Worker; retention 1 day |
| Workers AI | `@cf/baai/bge-small-en-v1.5`, `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | |
| Rate limiter | namespace 2024125, 10 requests / 60 s per IP | AC-SEC-01 |
| Cron | `*/5 * * * *` | outbox drain |

## Migrations and restore point (`evidence/deployments/remote-db-setup.txt`)
1. **Time Travel restore point recorded BEFORE any migration**:
   bookmark `00000001-00000000-0000513b-f9730dc290c77b290d0c7f900f70289c`.
   Restore: `npx wrangler d1 time-travel restore bookstore-2024124-db --bookmark=<that bookmark>`.
   (`wrangler d1 export` cannot be used: the DB contains the FTS5 virtual table.)
2. `wrangler d1 migrations list DB --remote` → 0001–0004 pending; `apply` → all ✅.
3. Seed: `node scripts/seed.mjs --remote` (`ON CONFLICT DO NOTHING`: re-running never resets stock or orders).
   Remote counts after seed: 12 books, 5 courses, 13 links, 0 orders.
4. Vectors: `npm run index:demo` (reads the remote D1, writes the demo index, waits until 12/12 visible).

## Guards
- `WRITES_ENABLED = "false"` on the demo env → every POST except `/api/recommendations` returns 403 before touching D1.
- AI cost guard: rate limiter checked before any Workers AI call.
- Test-only hooks (`TEST_HOOKS`, `AI_MODE=fake`) are **not** set on the demo (`AI_MODE=real`).

## Smoke result (read-only) — `evidence/deployments/smoke-demo.txt`, re-run with `node scripts/smoke-demo.mjs --with-ai --burst`
**22/22 PASS** (2026-12-08 15:09 UTC): HTML/CSS/JS 200; health; 12 books; LIKE `database` → 10,1,2; FTS `databa`;
CHG-003 long query 200; course list; CS204 API = remote SQL (1, 9, 10); unknown course 404; wrong status key 404;
**POST /api/orders, /api/courses/5/books, /api/admin/outbox/drain → 403** and **remote D1 unchanged**
(stock 5, orders 0, links 13 before and after); real semantic search (1, 2, 9, 10, 7) with prices = remote SQL;
real RAG (book 1); off-topic → []; burst → `400 ×8, 429 ×4`.

## Incidents (actual)
- **workers.dev propagation:** for ~3 minutes after the first deploy about half of the requests returned Cloudflare
  `error code: 1042`. A poll showed 4/15 OK at 23:04:49 and 15/15 at 23:05:06 (local time); no code change. The first smoke
  run during that window is not used as evidence.
- **Wrangler 4.50 → 4.171.1:** 4.50 could not create remote-binding preview sessions (error 1031), so local dev
  could not reach real AI/Vectorize. All 138 tests were re-run on 4.171.1.

## Local write acceptance (same code revision)
Full purchase journey in the browser on local dev — see `docs/browser-test-report.md` and
`evidence/sql/lab3-browser-order-rows.txt`. Concurrency, idempotency, rollback, outbox, duplicate consumer and
retry: `evidence/tests/lab3-integration.txt` (54/54).

## Limitations
- The demo is read-only by design; purchases are demonstrated locally.
- If a migration is ever wrong: restore with Time Travel (above). Rolling back Worker code does not undo D1 migrations.
