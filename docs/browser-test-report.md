# Browser Test Report

| Date | Local/remote target | AC | Action | API response / D1 proof | Screenshot path | Actual result |
|---|---|---|---|---|---|---|
| 2026-12-01 | local dev | AC-UI-01..03 | catalog, search `database`, details | IDs 10, 1, 2 = direct SQL (`evidence/sql/search-direct-sql.txt`) | evidence/setup/browser-shell.png | PASS |
| 2026-12-03 | local dev | AC-UI-04/05 | buy 1 × Database Fundamentals | 201, stock refreshed from D1 (`evidence/sql/lab2-order-rows.txt`) | — | PASS |
| 2026-12-08 | local dev (built-in browser, http://127.0.0.1:8787) | AC-UI-01/02 | keyword search `database` | Results “database” (3): 10, 1, 2 | evidence/browser/lab3-01-purchase-receipt.jpg | PASS |
| 2026-12-08 | local dev | AC-UI-04, AC-UI-06 | open Database Fundamentals (5 in stock) → Buy, qty 1, demo-a | receipt Order ID 2, $25.00; stock shown 4 in list and detail; status "Processed"; D1: order 2, item, event published+processed, inbox row, sales_daily = SUM(order_items) (`evidence/sql/lab3-browser-order-rows.txt`) | evidence/browser/lab3-01-purchase-receipt.jpg | PASS |
| 2026-12-08 | local dev (real Vectorize dev index) | AC-UI-06, AC-SEM-01 | Search by meaning: "beginner books for learning databases" | 1 (0.797), 2 (0.709), 9 (0.706), 10 (0.657), 7 (0.615); book 1 shows **4 in stock** (the new D1 value) | evidence/browser/lab3-02-semantic-results.jpg | PASS |
| 2026-12-08 | local dev (real Workers AI) | AC-UI-07, AC-RAG-01/02 | Ask AI: "I am new to SQL. What should I read first?" | 1 card: Database Fundamentals, $25.00, 4 in stock, "verified in D1 · ID 1", reason labelled "AI says" | (page text recorded in session) | PASS |
| 2026-12-08 | local dev | extension AC-EXT-04 | Course CS204 | Required textbooks for CS204 (3): 10, 1, 9 = SQL; card "Learning SQL Step by Step" opens details (ID 9, $21.00, 8 in stock, Buy form) | evidence/browser/lab3-03-textbooks-cs204.jpg | PASS |
| 2026-12-08 | deployed demo | read-only smoke | `node scripts/smoke-demo.mjs --with-ai --burst` | 22/22 PASS (`evidence/deployments/smoke-demo.txt`) | — | PASS |

Never expose request keys, secrets or private browser information. (Request keys are kept in memory only and sent in a header.)
