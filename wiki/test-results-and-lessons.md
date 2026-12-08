# Test Results and Lessons

## Lab 0 (2026-11-28, Node v26.8.1, macOS)
| Verification | Result | Evidence |
|---|---|---|
| npm ci | Pass (after approving esbuild/workerd install scripts) | — |
| Worker type generation | Pass | `evidence/setup/generate-types.txt` |
| TypeScript typecheck | Pass (no errors) | `evidence/setup/typecheck.txt` |
| React build | Pass — public/assets/app.js 185.4 KB | `evidence/setup/build.txt` |
| Unit tests | Pass — 1/1 | `evidence/setup/test-unit.txt` |
| UI tests | Pass — 2/2 | `evidence/setup/test-ui.txt` |
| D1 SELECT 1 (local) | Pass — `{"ok": 1}` | `evidence/setup/d1-select1.txt` |
| Worker Health API | Pass — HTTP 200 `{"status":"ok","d1":1}` | `evidence/setup/health-api.txt` |
| Browser React Shell screenshot | Pass — page shows "Worker and D1 connected (SELECT 1)" | `evidence/setup/browser-shell.png` |
| Browser network requests | Pass — /, styles.css, assets/app.js, api/health all 200 | `evidence/setup/browser-network.txt` |
| OpenClaw project selection | Pass — main agent selected online-bookstore-2024124, no files changed | `evidence/setup/openclaw-selection.md` |

## Lessons Learned
- The starter had no package-lock.json, so it was generated with `npm install --package-lock-only` before `npm ci`.
- npm 11 blocks package install scripts by default; esbuild and workerd had to be approved or the build/D1 tools would not work.

## Open Issues
- Node 26 is installed but package.json asks for Node 22 (no failures seen).
- Remote D1 database not created yet (only needed for later labs).

## Lab 1 (2026-12-01, local Worker + D1)
| Verification | Result | Evidence |
|---|---|---|
| Migration 0001 applied locally | Pass — 11 commands | `evidence/sql/migration-apply.txt` |
| Seed | Pass — 4 categories, 2 customers, 12 books | `evidence/sql/seed.txt` |
| JOIN and GROUP BY | Pass — Databases 6 books, Programming 2, AI 2, Software Engineering 2 | `evidence/sql/join-groupby.txt` |
| Constraint violations | Pass — CHECK, FK and UNIQUE all rejected | `evidence/sql/constraints.txt` |
| API search vs direct SQL | Match — ids [10, 1, 2] | `evidence/sql/api-catalog-search.txt`, `search-direct-sql.txt` |
| Typecheck | Pass | `evidence/tests/lab1-typecheck.txt` |
| Unit tests | Pass — 10/10 | `evidence/tests/lab1-unit.txt` |
| UI tests | Pass — 8/8 | `evidence/tests/lab1-ui.txt` |
| Integration tests | Pass — 16/16 | `evidence/tests/lab1-integration.txt` |
| Browser: search "database" | Pass — network shows GET /api/books/search?q=database 200; 3 results | manual check 2026-12-01 |

### Lessons
- wrangler 4.50 `d1 execute --file` crashed on Node 26 (FileHandle GC error) in the test script; passing the SQL with `--command=` works.
- A seed that starts with a `--` comment must be passed as `--command=<sql>`, or wrangler reads it as a flag.
- The test project imports Worker code but not the generated Worker types, so routes use a small structural DB type.

## Lab 2 (2026-12-03, local Workers + isolated D1)
| Verification | Result | Evidence |
|---|---|---|
| Migration 0002 (FTS5) applied locally | Pass — 6 commands | `evidence/sql/migration-0002-apply.txt` |
| Typecheck | Pass | `evidence/tests/lab2-typecheck.txt` |
| Unit tests | Pass — 27/27 | `evidence/tests/lab2-unit.txt` |
| UI tests | Pass — 14/14 | `evidence/tests/lab2-ui.txt` |
| Integration (orders, FTS, catalog, starter) | Pass — 37/37 | `evidence/tests/lab2-integration.txt` |
| AC-ORDER-03 concurrency, 20 trials | 20/20 correct (one 201 + one 409, stock 0, 1 order/item/event), 0 orphans | same file |
| Negative control without CHECK | Oversold in 20/20 trials (stock −1, 2 orders) — test has detection power | same file |
| Negative control with CHECK | Negative stock 0/20; orphan order in 20/20 trials | same file |
| Browser purchase | Pass — POST /api/orders 201, receipt order 2, stock 4 → 3 refetched | `evidence/sql/lab2-order-rows.txt` |

### Lessons
- `wrangler d1 execute --json` prints SQL NULL as the string "null"; tests check `IS NULL` instead.
- A zero-row UPDATE is not an error; an unknown book still fails because the price subquery gives NULL into `unit_price_cents NOT NULL`.
- The unsafe worker needed a 25 ms simulated latency between read and write so the race shows up reliably on a local machine (documented in the file).
- CI on the first `core-a` tag failed intermittently with `SQLITE_BUSY` (the `main` run of the same commit passed): test files ran in parallel and the direct-SQL helper wrote while a Worker was writing. Fix: integration files run one at a time, and the helper retries on a busy lock. Then 3/3 local runs passed.

## Lab 3 / Lab 4 (2026-12-08)
| Verification | Result | Evidence |
|---|---|---|
| Typecheck | Pass | `evidence/tests/lab3-typecheck.txt` |
| Unit tests (node:sqlite, real migrations) | Pass — 63/63 | `evidence/tests/lab3-unit.txt` |
| UI tests | Pass — 21/21 | `evidence/tests/lab3-ui.txt` |
| Integration (local Workers, D1, Queue, fake AI) | Pass — 54/54 | `evidence/tests/lab3-integration.txt` |
| Duplicate Queue delivery | `sales_daily` unchanged, 1 `processed_events` row | same file |
| Producer failure → cron drain | order 201, event published later, processed once | same file |
| CHG-003 regression (54-char query) | before 500, after 200 | `evidence/tests/chg-003-*.txt` |
| Deployed smoke | Pass — 22/22, purchase 403 | `evidence/deployments/smoke-demo.txt` |
| Browser journey (local) | purchase, status Processed, semantic, RAG, CS204 textbooks | `evidence/browser/lab3-*.jpg` |

### Lessons
- D1 rejects LIKE patterns longer than 50 bytes; only a measured evaluation with a long query found it.
- `llama-3.1-8b-instruct` was deprecated; a live call found it (error 5028), tests with the fake adapter could not.
- `wrangler dev --local` silently disables remote AI/Vectorize bindings.
- Integration fixture IDs must not overlap between test files.
- workers.dev returned 1042 for ~3 minutes after the first deploy; wait and re-run smoke before concluding.

