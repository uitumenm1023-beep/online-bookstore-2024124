# Individual extension draft — Lab 1
Status: Not approved. Full draft: `specs/004-university-textbook-store/spec.md` (from `docs/proposal.md`).
- Problem / users: university students do not know which textbooks their courses require.
- New entity or relationship and why needed: `courses` and junction table `course_books`; courses M:N books.
- Draft ERD / cardinality / constraints: courses 1:N course_books N:1 books; composite PK (course_id, book_id); `courses.code` UNIQUE.
- User story: as a student, I select a course and see its required textbooks so I buy the correct books.
- Two normal ACs and one failure/boundary AC: AC-EXT-01 (two linked books shown), AC-EXT-04 (no books → empty list), AC-EXT-02 (duplicate link rejected), AC-EXT-03 (unknown course → 404).
- SQL, API and React interaction: JOIN course_books → books by course_id; `GET /api/courses/:id/books`; course dropdown → textbook list.
- Out of scope: real university systems, login, real personal data, payments.
