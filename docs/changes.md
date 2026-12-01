# Changes

| CHG ID | Date | Original requirement | Observed issue | Proposed change / AC | Approval | Commit / regression evidence |
|---|---|---|---|---|---|---|
| CHG-001 | 2026-12-01 | FR-SEARCH-01: `q` matched as a literal substring; whitespace not specified | **Case A (behavior missing).** `q=%20%20database%20%20` returned `200 {books:[]}`, while `q=database` returned ids `[10, 1, 2]`. `q=%20%20%20` returned `200 []` instead of an error. | FR-SEARCH-06 + AC-SEARCH-06: trim leading/trailing whitespace before validation; padded query returns the same results; whitespace-only query returns 400 | Approved by Munkhdul Uitumen, 2026-12-01 | Observed in `12ec22e` (`evidence/tests/chg-001-before.txt`). Spec change and fix in the CHG-001 commits; regression test in `tests/integration/catalog.test.ts` and `tests/unit/search.test.ts`; after-evidence `evidence/tests/chg-001-after.txt` |

## CHG-001 detail
- **Reason:** users often copy a word with spaces around it, or tap space by accident on a phone.
  The search should not fail silently because of invisible characters.
- **Impact:** only `GET /api/books/search` input handling. No schema or UI change.
- **Order of work (living spec):** observe → record CHG-001 → update spec (FR/AC-SEARCH-06) → change code → add regression tests → rerun all tests.
- **Case:** A. The first implementation did not trim, so the behavior was missing, not added silently.
