# Individual Database Extension Proposal

Status: Draft — waiting for student review and instructor approval

## 1. Project Information
- Student Name: Munkhdul Uitumen
- Student ID: 2024124
- Course: Database Theory and Application
- Project: Online Bookstore
- Extension: University Textbook Store
- GitHub Repository: https://github.com/uitumenm1023-beep/online-bookstore-2024124
- Local Repository Path: /Users/munkhdul/Projects/online-bookstore-2024124

## 2. Problem
University students often don't know which textbooks their courses need, so they buy the wrong books or waste time searching.

## 3. Target Users
University students who need to find and buy the right textbooks for their courses.

## 4. Proposed Solution
Let a customer pick a university course and see the textbooks that course requires, loaded from the D1 database.

## 5. User Story
As a student, I want to select a course and see its required textbooks so that I can purchase the correct books.

## 6. New Database Entities
| Table | Important Columns |
|---|---|
| courses | id (PK), code (UNIQUE), name |
| books | existing common book table |
| course_books | course_id (FK → courses.id), book_id (FK → books.id) |

- One course can need many books, and one book can be used in many courses → **many-to-many (M:N)**.
- `course_books` is the junction table that connects them.
- `PRIMARY KEY (course_id, book_id)` (composite key) stops the same book being linked to the same course twice.

### Proposed ERD / cardinality
```
courses 1 ──< course_books >── 1 books
        (1:N)               (N:1)
=> courses M:N books
```

## 7. Acceptance Criteria
| ID | Given / When | Expected Result |
|---|---|---|
| AC-EXT-01 | A course is linked to two books and the customer selects it. | Exactly two textbooks are displayed. |
| AC-EXT-02 | The same course–book link is inserted again. | The database rejects the duplicate (PRIMARY KEY constraint error). |
| AC-EXT-03 | A customer requests an unknown course ID. | The API returns HTTP 404. |

## 8. Proposed SQL (not run in Lab 0 — tables don't exist yet)
```sql
SELECT c.name AS course_name, b.title, b.author, b.price_cents, b.stock
FROM course_books cb
JOIN courses c ON c.id = cb.course_id
JOIN books   b ON b.id = cb.book_id
WHERE c.id = ?;
```

## 9. Proposed API
`GET /api/courses/:id/books` — the Worker runs the parameterized JOIN above and returns JSON.

## 10. Proposed React UI
- Course selection dropdown
- Required textbook list (title, author, price, stock)
- Loading, empty and error states

Flow: Select course in React → `GET /api/courses/:id/books` → Worker → D1 JOIN → JSON → React textbook list.

## 11. Database Concepts
Primary key, foreign key, many-to-many relationship, junction table, composite primary key, JOIN, data integrity.

## 12. Out of Scope
- Real payment processing
- Real student login / authentication
- Integration with a real university registration system
- Real student personal information

## 13. Verification Plan
- Check course–book links with SQL.
- Try inserting a duplicate link and confirm it is rejected.
- Test the API response (200 for a known course, 404 for an unknown one).
- Test the React UI.
- Compare what the browser shows with the actual D1 rows.

## 14. Current Status
Proposal only. Implementation and verification are planned for later Labs (extension is scheduled for Lab 3).
Lab 0 environment evidence: `evidence/setup/`.
