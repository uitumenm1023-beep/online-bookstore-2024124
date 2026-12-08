# Plan — 003 Core B

Status: **Proposed 2026-12-08 — awaiting student approval** · Spec: `spec.md` · Data model: `data-model.md`

## Event flow
```
POST /api/orders ──batch commits (Lab 2)──► publishOrderEvents()            src/services/events.ts
                                              queue.send({eventId}) ok? → UPDATE published_at
                                              send fails?               → leave NULL (order is still 201)
cron */5 * * * * ──► scheduled() ──► drainOutbox(): SELECT … WHERE published_at IS NULL ORDER BY id LIMIT 50
Queue ──► queue() ──► handleBatch() ──► consumeEvent(eventId)
                       DB.batch([ INSERT processed_events(event_id)          -- PK = idempotency key
                                  INSERT sales_daily … ON CONFLICT DO UPDATE  -- the observable effect
                                  UPDATE order_events SET processed_at ])
                       batch throws → SELECT processed_events: found → 'duplicate' (ack) · else rethrow (retry)
GET /api/orders/:id/status + X-Request-Key ──► JOIN orders/order_events WHERE o.id = ? AND o.request_key = ?
```

## Semantic search and RAG
```
query ─► AiAdapter.embed (bge-small, 384) ─► Vectorize.query topK 10 ─► score ≥ 0.58 ─► parseVectorId
      ─► SELECT … FROM books WHERE id IN (?, …)  (D1 hydration, ranking kept, missing IDs dropped)
RAG:  verified books (≤5) ─► system prompt + <books>[id=N] title by author: description</books>
      ─► llama-3.3-70b ─► parse JSON, keep IDs ∈ context, clean reasons ─► SELECT books again ─► cards
```
`AiAdapter` (`src/services/ai.ts`) hides Workers AI and Vectorize. `AI_MODE=fake` selects a deterministic
adapter used only by automated tests (hashed bag-of-words embedding; fake index = D1 books + stale ID 9999;
fake model also suggests unknown ID 777 and a made-up price).

## Threshold calibration (actual, 2026-12-08, dev index, `evidence/sql/vectorize-threshold-probe.txt`)
| Query | Top scores | Decision |
|---|---|---|
| beginner books for learning databases | 1: 0.797, 2: 0.709, 9: 0.706, 10: 0.657, 7: 0.615 | relevant ≥ 0.6 |
| sql joins | 9: 0.729, 1: 0.707, 2: 0.663 | relevant |
| how do I make my app search by meaning | 6: 0.673, 12: 0.621, then ≤ 0.499 | keep 6, 12 |
| keeping data correct when two people buy at once | 3: 0.583, 1: 0.577, 9: 0.573 | borderline |
| gardening tomatoes (off-topic) | max 0.442 | must return nothing |

Off-topic queries stay below 0.45; relevant matches are 0.58–0.80. **0.58** keeps the relevant set and
leaves a 0.14 margin above off-topic noise. It is a variable (`SEMANTIC_MIN_SCORE`), so it can be re-tuned.

## Resources (created 2026-12-08 with student approval, `evidence/deployments/resources-create.txt`)
- Queue `bookstore-2024124-order-events` (message retention 86400 s — the account rejected the 4-day default)
- Vectorize `bookstore-2024124-books-dev` and `bookstore-2024124-books-demo` (384, cosine)
- D1 `bookstore-2024124-db` (remote demo database)
- Rate limiter namespaces 2024124 (dev, 20/min) and 2024125 (demo, 10/min)
- Wrangler upgraded 4.50.0 → 4.171.1: 4.50 could no longer open remote-binding preview sessions (Cloudflare error 1031).

## Tests
- Unit (node:sqlite running the real migrations): `tests/unit/events.test.ts`, `tests/unit/semantic.test.ts`.
- Integration (real local Worker + local Queue + `--test-scheduled`): `tests/integration/events.test.ts`, `tests/integration/semantic.test.ts`.
- UI: `tests/ui/lab3.test.tsx`.
