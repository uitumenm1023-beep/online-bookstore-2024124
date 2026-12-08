# Reflection

> **Draft prepared with Claude Code from the actual project record (2026-12-08). Rewrite it in your own words
> before submitting — the instructor will ask you to explain every line.**

- **What I built and verified:** an online bookstore where every price, stock value, order and textbook list comes
  from D1. Core A (Dec 3): normalized 6-table schema, LIKE + FTS5 search, atomic purchase with stock CHECK,
  idempotent retries, outbox. Core B (Dec 8): Queue consumer with an inbox table, scheduled drain, scoped status,
  semantic search with Vectorize, grounded RAG, rate limiting. Extension: University Textbook Store (courses M:N
  books). 138 automated tests pass; the read-only demo is deployed and passes a 22-check smoke test.
- **Relational model / SQL / integrity lessons:** the database, not the application, must enforce the rules
  (`CHECK (stock >= 0)` stopped overselling 20/20 times; the negative control oversold 20/20 without it). A junction
  table with a composite PK is the only correct way to store M:N, and attributes of the *pair* (`required`) belong on
  the junction table. A derived table (`sales_daily`) is fine if it is a rebuildable projection. Idempotency comes
  from a primary key inside the same transaction as the effect.
- **AI contribution versus my decisions:** the AI (Claude Code) wrote most of the code, tests and documents. I
  chose the extension, approved the specs and CHGs, approved creating Cloudflare resources and deploying, and
  decided that the deployed demo stays read-only.
- **AI errors or labeled fault exercise:** E-1 the AI used a deprecated model (found by a live call); E-2 a broken
  price/stock filter (unit test); E-3 a fixture ID collision (integration test). F-1 is a labelled fault exercise
  (wrong JOIN through `category_id`). Details: `docs/ai-error-analysis.md`.
- **Living spec and wiki contributions:** CHG-001 (trim), CHG-002 (required vs optional textbooks, new requirement),
  CHG-003 (D1 50-byte LIKE limit — found by *measuring* search, not by a unit test). Each one: evidence → spec
  commit → code → regression test.
- **Unmet criteria and improvements:** CI on GitHub must be confirmed after pushing; semantic search misses some
  paraphrases (hybrid FTS5 + vector ranking would help); no dead-letter queue; multi-book cart not built.
