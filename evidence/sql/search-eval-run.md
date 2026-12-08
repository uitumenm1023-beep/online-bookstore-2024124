# Search evaluation run — 2026-12-08T15:11:10.731Z — http://127.0.0.1:8787 — 5 trials per query/method
| Query | Kind | Relevant IDs | Method | Status | Returned IDs (rank order) | Precision@≤5 | Recall@5 | First ms | Warm median ms | Same IDs every trial |
|---|---|---|---|---|---|---|---|---|---|---|
| `database` | exact keyword | 1, 2, 3, 9, 10, 12 | like | 200 | 10, 1, 2 | 3/3 = 1.00 | 3/6 | 44.7 | 5.7 | yes |
| `database` | exact keyword | 1, 2, 3, 9, 10, 12 | fts | 200 | 1, 10, 2 | 3/3 = 1.00 | 3/6 | 5.3 | 4.3 | yes |
| `database` | exact keyword | 1, 2, 3, 9, 10, 12 | semantic | 200 | 1, 2, 10, 9, 3 | 5/5 = 1.00 | 5/6 | 422.5 | 357.7 | yes |
| `Nora Sample` | exact author | 5, 9 | like | 200 | 9, 5 | 2/2 = 1.00 | 2/2 | 9.6 | 4.2 | yes |
| `Nora Sample` | exact author | 5, 9 | fts | 200 | 5, 9 | 2/2 = 1.00 | 2/2 | 3.9 | 4.4 | yes |
| `Nora Sample` | exact author | 5, 9 | semantic | 200 | 9, 5 | 2/2 = 1.00 | 2/2 | 351.2 | 365.4 | yes |
| `  DATABASE  ` | case + whitespace | 1, 2, 3, 9, 10, 12 | like | 200 | 10, 1, 2 | 3/3 = 1.00 | 3/6 | 7.7 | 4.3 | yes |
| `  DATABASE  ` | case + whitespace | 1, 2, 3, 9, 10, 12 | fts | 200 | 1, 10, 2 | 3/3 = 1.00 | 3/6 | 4.0 | 4.0 | yes |
| `  DATABASE  ` | case + whitespace | 1, 2, 3, 9, 10, 12 | semantic | 200 | 1, 2, 10, 9, 3 | 5/5 = 1.00 | 5/6 | 342.6 | 356.0 | yes |
| `databa` | word prefix | 1, 2, 3, 9, 10, 12 | like | 200 | 10, 1, 2 | 3/3 = 1.00 | 3/6 | 5.5 | 4.0 | yes |
| `databa` | word prefix | 1, 2, 3, 9, 10, 12 | fts | 200 | 1, 10, 2 | 3/3 = 1.00 | 3/6 | 4.3 | 3.8 | yes |
| `databa` | word prefix | 1, 2, 3, 9, 10, 12 | semantic | 200 | 10, 2, 1 | 3/3 = 1.00 | 3/6 | 353.2 | 358.5 | yes |
| `beginner books for learning databases` | natural language | 1, 9, 10 | like | 200 | ∅ | 0 returned | 0/3 | 7.1 | 4.2 | yes |
| `beginner books for learning databases` | natural language | 1, 9, 10 | fts | 200 | ∅ | 0 returned | 0/3 | 4.0 | 4.1 | yes |
| `beginner books for learning databases` | natural language | 1, 9, 10 | semantic | 200 | 1, 2, 9, 10, 7 | 3/5 = 0.60 | 3/3 | 344.1 | 357.9 | yes |
| `how can my app find books by meaning` | natural language | 6, 7 | like | 200 | ∅ | 0 returned | 0/2 | 8.7 | 4.0 | yes |
| `how can my app find books by meaning` | natural language | 6, 7 | fts | 200 | ∅ | 0 returned | 0/2 | 2.8 | 4.0 | yes |
| `how can my app find books by meaning` | natural language | 6, 7 | semantic | 200 | 6, 12 | 1/2 = 0.50 | 1/2 | 350.5 | 395.6 | yes |
| `keeping data correct when two people buy the last copy` | natural language | 3 | like | 200 | ∅ | 0 returned | 0/1 | 4.9 | 4.1 | yes |
| `keeping data correct when two people buy the last copy` | natural language | 3 | fts | 200 | ∅ | 0 returned | 0/1 | 3.8 | 3.8 | yes |
| `keeping data correct when two people buy the last copy` | natural language | 3 | semantic | 200 | ∅ | 0 returned | 0/1 | 338.1 | 360.4 | yes |
| `chocolate cake` | no match | ∅ | like | 200 | ∅ | correct (empty) | — | 13.5 | 4.3 | yes |
| `chocolate cake` | no match | ∅ | fts | 200 | ∅ | correct (empty) | — | 4.2 | 4.4 | yes |
| `chocolate cake` | no match | ∅ | semantic | 200 | ∅ | correct (empty) | — | 363.7 | 360.6 | yes |

| Method | Median of warm medians (ms) |
|---|---|
| like | 4.2 |
| fts | 4.1 |
| semantic | 359.5 |
