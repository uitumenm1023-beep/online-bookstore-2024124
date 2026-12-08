# Search Evaluation

Run: 2026-12-08, local dev (`npm run dev`: local D1 + **real** Workers AI / Vectorize dev index), 12 seed books.
Script: `scripts/search-eval.mjs` (5 trials per query and method). Raw output: `evidence/sql/search-eval-run.md`.
Query plans: `evidence/sql/explain-query-plan.txt`.

## Method
- **Relevance labels were fixed before the run** from the book descriptions in `sql/seed.sql`.
  Database topic = {1, 2, 3, 9, 10, 12}.
- **Precision@≤5** = relevant IDs among the returned top 5 ÷ number returned (k = min(5, returned)).
  **Recall@5** = relevant IDs found in the top 5 ÷ all relevant IDs.
- **Latency** = client → local Worker → response, measured in Node with `performance.now()`.
  "First" = trial 1 of that query/method; "warm" = median of trials 2–5. A 429 would be waited out and not timed (none happened).
- LIKE and FTS5 run fully locally; semantic search makes two remote calls (Workers AI embedding + Vectorize query),
  so its latency includes the network from Mongolia to Cloudflare. **Latencies are not comparable to the deployed URL.**

## Results (actual)
| Query | Kind | Relevant | LIKE IDs | FTS5 IDs | Semantic IDs (score order) | Best |
|---|---|---|---|---|---|---|
| `database` | exact keyword | 1,2,3,9,10,12 | 10,1,2 (P 1.00, R 3/6) | 1,10,2 (P 1.00, R 3/6) | 1,2,10,9,3 (P 1.00, R 5/6) | semantic finds 9 and 3, which do not contain the word |
| `Nora Sample` | exact author | 5,9 | 9,5 | 5,9 | 9,5 | all equal |
| `  DATABASE  ` | case + whitespace | as `database` | same as `database` | same | same | all handle case/trim (CHG-001) |
| `databa` | word prefix | 1,2,3,9,10,12 | 10,1,2 | 1,10,2 | 10,2,1 | all; FTS by prefix `*`, LIKE by substring |
| `beginner books for learning databases` | natural language | 1,9,10 | ∅ | ∅ | 1,2,9,10,7 (P 0.60, R 3/3) | **semantic only** |
| `how can my app find books by meaning` | natural language | 6,7 | ∅ | ∅ | 6,12 (P 0.50, R 1/2) | semantic only (partial) |
| `keeping data correct when two people buy the last copy` | natural language | 3 | ∅ (**was 500 before CHG-003**) | ∅ | ∅ | none — semantic top score 0.58 was just below threshold for this wording |
| `chocolate cake` | no match | ∅ | ∅ | ∅ | ∅ | all correct |

| Method | Median of warm medians | First-request range |
|---|---|---|
| SQL LIKE | 4.2 ms | 4.9–44.7 ms |
| FTS5 | 4.1 ms | 2.8–5.3 ms |
| Semantic (AI + Vectorize, remote) | 359.5 ms | 338–423 ms |

Every method returned the **same IDs on all 5 trials** (deterministic).

## Query plans (`EXPLAIN QUERY PLAN`, local D1)
| Search | Plan | Meaning |
|---|---|---|
| LIKE `%q%` | `SCAN books USING INDEX idx_books_title` | full scan (leading `%` cannot seek); the title index only gives the ORDER BY |
| instr (CHG-003) | `SCAN books USING INDEX idx_books_title` | same cost as LIKE |
| FTS5 | `SCAN books_fts VIRTUAL TABLE INDEX 0:M2` + `SEARCH b USING INTEGER PRIMARY KEY` | inverted index lookup, then PK join |
| Semantic hydration | `SEARCH books USING INTEGER PRIMARY KEY` | only the IDs Vectorize returned |
| Textbooks of a course | `SEARCH cb USING INDEX sqlite_autoindex_course_books_1 (course_id=?)` | the composite PK serves the JOIN |
| Courses of a book | `SEARCH course_books USING INDEX idx_course_books_book_id` | the extra index |

## Interpretation
1. **Different semantics, different correct answers.** LIKE = substring, FTS5 = words/prefixes ranked by bm25,
   semantic = meaning. For `database`, LIKE/FTS5 are *correct* for "title or author contains the word"
   but miss books 3, 9, 12 that are *about* databases. Semantic finds them.
2. **Natural language needs semantic search.** Both keyword engines return nothing for sentences.
3. **Precision cost of meaning.** Semantic also returned 2 (indexing) and 7 (Grounded AI) for "beginner"; the
   threshold (0.58) trades recall for precision. The "two people buy the last copy" query shows the other side:
   the right book (3) scored just under the threshold, so it was missed. Documented limitation; a hybrid
   (FTS5 + vector) ranking is the natural next step.
4. **Speed.** At 12 rows LIKE and FTS5 are the same speed; FTS5's advantage (index lookup instead of scan) only
   matters with many rows. Semantic is ~90× slower here because of two remote calls — that is network, not SQL.
5. **The evaluation found a real bug** (CHG-003): a 54-character keyword query returned 500 because D1 limits
   LIKE patterns to 50 bytes.
