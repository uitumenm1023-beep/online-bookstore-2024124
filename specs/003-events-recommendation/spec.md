# Feature 003 — Order events, semantic search and grounded recommendations (Core B)

Status: **Proposed 2026-12-08 — awaiting student approval** · Owner: Munkhdul Uitumen (2024124)
Course IDs: CORE-06 (Queue consumer), CORE-07 (semantic search), CORE-08 (recommendation)

## User stories
- **US-8 (order processing):** After I buy, I can see whether my order has been processed, and nobody else can see my order.
- **US-9 (search by meaning):** I can describe what I want to learn in my own words and get matching books.
- **US-10 (ask AI):** I can ask a question and get book suggestions, but prices and stock are always the real ones.

## Functional requirements
| ID | Requirement |
|---|---|
| FR-EVT-01 | After the purchase batch commits, the Worker sends `{eventId}` for the new `order_events` row to the Queue `ORDER_QUEUE`, then sets `published_at`. A failed send never changes the 201 receipt. |
| FR-EVT-02 | A cron trigger (`*/5 * * * *`) runs `scheduled()`, which sends every event with `published_at IS NULL` (oldest first, max 50 per run) and marks each one only after its send succeeds. A write-guarded `POST /api/admin/outbox/drain` runs the same code for demos (403 on the read-only deployment). |
| FR-EVT-03 | The Queue consumer uses the inbox pattern: one D1 batch inserts `processed_events(event_id)` (PK), adds the order's quantities to `sales_daily`, and sets `order_events.processed_at`. A duplicate delivery fails on the PK and rolls back the whole batch. |
| FR-EVT-04 | The consumer acks processed, duplicate (already in `processed_events`) and permanently invalid messages (bad body, unknown event ID); it retries any other failure (`retry`, delay 5 s, `max_retries` 5). Exactly-once delivery is **not** claimed. |
| FR-EVT-05 | `GET /api/orders/:id/status` requires header `X-Request-Key` equal to `orders.request_key`. Response `{orderId, status}` with status `pending` (not sent), `published` (sent, not processed) or `processed`. Missing, malformed or wrong key and unknown order all return the same 404 `NOT_FOUND`. The key is never put in a URL. |
| FR-SEM-01 | Books are embedded with `@cf/baai/bge-small-en-v1.5` (384 dimensions, cosine) from `title. author. description`, vector ID = `String(books.id)`, no price/stock in Vectorize. Separate indexes: `bookstore-2024124-books-dev` (local D1) and `bookstore-2024124-books-demo` (remote D1). |
| FR-SEM-02 | `GET /api/books/semantic?q=…` (same trim/length validation as keyword search): embed the query, Vectorize top 10, keep matches with score ≥ `SEMANTIC_MIN_SCORE` (0.58, calibrated — see plan), accept only canonical positive-integer IDs, hydrate from D1 with one parameterized `IN (…)` query, drop IDs missing from D1, keep the vector ranking, return max 5 `{…book, score}`. AI/Vectorize failure → 503 `DEPENDENCY_UNAVAILABLE`. |
| FR-RAG-01 | `POST /api/recommendations {question}` (1–300 chars): retrieve up to 5 verified books (FR-SEM-02); if none → `200 {match:false, answer, books:[]}` without calling the model. |
| FR-RAG-02 | The model (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`) gets a system prompt and a delimited `<books>` list (single-line fields) and must answer JSON `{"recommendations":[{"id","reason"}]}`. Only IDs from the verified context are accepted (max 3, no duplicates). Reasons are cleaned of prices and stock counts. Non-JSON or no valid ID → no-match response. |
| FR-RAG-03 | Recommended books are re-read from D1 after the model answers. Price and stock shown are always the current D1 values. The answer is labelled as an AI suggestion. Model failure → 503. |
| FR-SEC-01 | `/api/books/semantic` and `/api/recommendations` check the Workers Rate Limiting binding `AI_LIMITER` (key = client IP) **before** any AI call; over the limit → 429 `RATE_LIMITED`. Limits: 20/min local dev, 10/min deployed demo. |
| FR-UI-06 | The receipt shows `OrderEventStatus` (bounded polling, max 6 × 1.5 s, plus a Refresh button). `SemanticSearch` shows ranked cards with score, empty, error and rate-limit states. |
| FR-UI-07 | `RecommendationPanel` shows the labelled AI answer and cards with D1 price/stock and ID; a card opens the normal book detail. AI text is rendered as text (React escaping), never as HTML. |

## Acceptance criteria
| AC | Expected outcome |
|---|---|
| AC-EVT-01 | every committed order event is eventually published to the Queue, referencing its stable event ID; delivery duplicates are permitted |
| AC-EVT-02 | same event delivered twice changes processed state **and the `sales_daily` aggregate** only once (aggregate equals the sum of committed order_items) |
| AC-EVT-03 | failed publication/consumption can be retried without losing the committed event |
| AC-EVT-04 | unpublished events are re-sent by the scheduled drain; a drain run with nothing pending changes nothing |
| AC-EVT-05 | order status requires the matching `X-Request-Key`; wrong or missing key returns the same 404 as a missing order |
| AC-SEM-01 | natural language query returns ranked, existing D1 book IDs |
| AC-SEM-02 | stale/missing vector references are filtered; no false price or stock |
| AC-RAG-01 | recommendation book IDs must exist among verified retrieved D1 records |
| AC-RAG-02 | displayed prices and stock come from current D1, never model-generated values |
| AC-RAG-03 | no relevant verified book → explicit no-match response |
| AC-UI-06 | event status and semantic results render from actual APIs |
| AC-UI-07 | RAG cards match D1 and can open catalog detail; unavailable service clearly identified |
| AC-SEC-01 | semantic and recommendation endpoints are rate-limited on deployed targets; excess requests return 429 `RATE_LIMITED` without calling Workers AI |

## Clarifications (resolved)
- **Why publish inline and also drain?** Inline publish makes the normal case fast; the cron drain makes a lost send recoverable. A crash between send and `published_at` can send twice — allowed, because FR-EVT-03 makes the effect happen once.
- **Why `sales_daily`?** With only `processed_at`, a duplicate would be invisible. `sales_daily` is a projection a non-idempotent consumer would double-count, so AC-EVT-02 really tests something. It is a rebuildable read model, not authoritative data.
- **Status values:** three values (adds `published`) so the demo can show the Queue step; the course draft listed only pending/processed.
- **Generation model:** the course example `@cf/meta/llama-3.1-8b-instruct` was **deprecated on 2026-05-30** (observed error 5028 on 2026-12-08), so `llama-3.3-70b-instruct-fp8-fast` is used. See `docs/ai-error-analysis.md` (E-1).
- **Tests:** automated tests use a deterministic fake adapter (`AI_MODE=fake`); the real models are verified separately (evidence/sql/semantic-*.txt and the deployed smoke).

## Out of scope
Exactly-once delivery, dead-letter queue, real customer accounts, multi-book cart, Durable Objects.
