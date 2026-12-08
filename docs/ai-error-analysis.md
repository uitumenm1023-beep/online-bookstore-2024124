# AI error analysis — Lab 3 (2026-12-08)

The code for Lab 3 was written with Claude Code (AI). Below are the **actual** errors observed while it
was built and tested, followed by one **explicitly labelled fault exercise**. Each one names the AC it
violated, how it was detected, the root cause and the regression protection.

## Observed errors (real, this session)

### E-1 — AI chose a deprecated generation model (dependency error, found by live smoke)
- **What happened:** the first RAG implementation used `@cf/meta/llama-3.1-8b-instruct` (the course example,
  and what the AI "knew"). In local dev, every `POST /api/recommendations` returned **503** or a no-match.
- **Detection:** live call against real Workers AI; the raw error was
  `AiError: 5028: @cf/meta/infire-llama-3.1-8b-instruct was deprecated on 2026-05-30`.
- **Violated:** AC-RAG-01 / AC-UI-07 (no real recommendation possible). The 503 path itself behaved correctly —
  the user saw "service unavailable", not invented books.
- **Root cause:** model name taken from outdated knowledge instead of the provider's current catalog.
- **Fix:** listed the catalog (`wrangler ai models list`), switched to `@cf/meta/llama-3.3-70b-instruct-fp8-fast`,
  re-ran the live check (IDs 1, 9, 10 for "beginner books for learning databases", all with D1 prices).
- **Lesson:** an AI's memory of an API is not evidence. Verify model names against the live catalog.

### E-2 — AI-written price/stock filter left a fragment (found by unit test)
- **What happened:** `sanitizeReason` used `/\b\d+\s*(copies|copy|in stock|left|available)\b/`. For
  "3 copies left" it removed "3 copies" and left the word "left".
- **Detection:** `tests/unit/semantic.test.ts › sanitizeReason removes prices and stock counts` failed before commit.
- **Violated:** FR-RAG-02 (model text must not carry stock claims) — the number was removed, the text was broken.
- **Fix:** two patterns: number + optional "copies" + (left|in stock|available), then number + copies.
- **Regression:** the same unit test.

### E-3 — AI-written test fixture reused an existing ID (found by integration test)
- **What happened:** new Lab 3 fixture books used IDs 3001–3003. The Lab 2 FTS sync test inserts its own book 3001,
  so the FTS test failed with `UNIQUE constraint failed: books.id`.
- **Detection:** `npm run test:integration` (1 failure out of 53).
- **Fix:** Lab 3 fixtures moved to 4001–4003 (`tests/fixtures/lab3-fixtures.sql`), each Lab 3 test uses its own book,
  so the `sales_daily` assertions are not affected by Lab 2 orders.
- **Lesson:** the PK caught the mistake; shared test databases need an ID plan.

## Labelled fault exercise (NOT an observed agent error)

### F-1 — wrong JOIN for "textbooks of a course" (instructor-style seeded fault)
This query was written **on purpose** to practise reviewing generated SQL. It was never in `src/`.
```sql
-- WRONG: treats a course like a category
SELECT b.id FROM books b JOIN courses c ON c.id = b.category_id WHERE c.id = 1;
-- → 1, 2, 3, 9, 10, 12   (every book in category 1 "Databases")
```
- **Violated:** AC-EXT-04 ("exactly the linked books"). CS204's required books are 1, 9, 10.
- **Root cause (relationship):** a course is related to books only through the **M:N junction table**
  `course_books`. `books.category_id` is a different 1:N relationship (categories → books). The IDs happen to
  match (course 1, category 1), so the query *looks* plausible and even returns real books.
- **Corrected SQL** (what `src/routes/courses.ts` uses):
```sql
SELECT b.id FROM course_books cb JOIN books b ON b.id = cb.book_id
WHERE cb.course_id = 1 AND cb.required = 1;   -- → 1, 9, 10
```
- **Proof the tests would catch it:** `tests/unit/courses.test.ts › fault exercise F-1` runs both queries on
  the real migration + seed and asserts they differ; `tests/integration/courses.test.ts` compares the API with
  the junction-table SQL.

## How generated SQL was verified (answer to "why trust the AI?")
1. Every SQL statement maps to an AC in `specs/003` / `specs/004`.
2. Unit tests run the **real migrations** in SQLite (`tests/helpers/sqlite-d1.ts`), not mocks.
3. Integration tests compare API output with direct D1 queries on a real local Worker.
4. Negative controls show the tests can fail: unsafe purchase (Lab 2), fault F-1 (Lab 3).
5. Live checks against real Workers AI / Vectorize found E-1, which no mock could find.
