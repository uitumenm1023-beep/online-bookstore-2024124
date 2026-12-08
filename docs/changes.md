# Changes

| CHG ID | Date | Original requirement | Observed issue | Proposed change / AC | Approval | Commit / regression evidence |
|---|---|---|---|---|---|---|
| CHG-001 | 2026-12-01 | FR-SEARCH-01: `q` matched as a literal substring; whitespace not specified | **Case A (behavior missing).** `q=%20%20database%20%20` returned `200 {books:[]}`, while `q=database` returned ids `[10, 1, 2]`. `q=%20%20%20` returned `200 []` instead of an error. | FR-SEARCH-06 + AC-SEARCH-06: trim leading/trailing whitespace before validation; padded query returns the same results; whitespace-only query returns 400 | Approved by Munkhdul Uitumen, 2026-12-01 | Observed in `12ec22e` (`evidence/tests/chg-001-before.txt`). Spec change and fix in the CHG-001 commits; regression test in `tests/integration/catalog.test.ts` and `tests/unit/search.test.ts`; after-evidence `evidence/tests/chg-001-after.txt` |
| CHG-002 | 2026-12-08 | 004 draft AC-EXT-01/04: a course shows "its textbooks"; draft schema `course_books(course_id, book_id)` had no required/optional distinction | **Case B (new requirement).** Real course reading lists mix required and optional books. Showing optional books as if they were required makes a student buy books they do not need, which is the exact problem the extension exists to solve. | Add `course_books.required INTEGER NOT NULL DEFAULT 1 CHECK (required IN (0,1))`. FR-EXT-02: `GET /api/courses/:id/books` returns **required books by default**; `?all=true` adds optional books. New **AC-EXT-06**. | Proposed 2026-12-08 — awaiting student approval | Spec commit before code (004 spec/plan/tasks). Tests: `tests/unit/courses.test.ts` (AC-EXT-06), `tests/integration/courses.test.ts`, `tests/ui/lab3.test.tsx` |

## CHG-001 detail
- **Reason:** users often copy a word with spaces around it, or tap space by accident on a phone.
  The search should not fail silently because of invisible characters.
- **Impact:** only `GET /api/books/search` input handling. No schema or UI change.
- **Order of work (living spec):** observe → record CHG-001 → update spec (FR/AC-SEARCH-06) → change code → add regression tests → rerun all tests.
- **Case:** A. The first implementation did not trim, so the behavior was missing, not added silently.

## CHG-002 detail
- **Why:** the draft could only say "linked or not". Course reading lists have required and optional books;
  the student story is "buy the *correct* books", so the default view must be the required ones.
- **Why a column on the junction table:** "required" depends on the pair (course, book), not on the book alone.
- **Impact:** migration 0004 (not yet applied anywhere when the change was made, so no data migration),
  courses API (`?all=`), TextbookPanel checkbox, one new AC. AC-EXT-01 now uses `all=true`.
- **Case:** B — a new requirement, not a bug in implemented behavior.
