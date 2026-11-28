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
