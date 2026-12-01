-- Lab 1 SQL proof queries (Review 2)

-- JOIN: every book with its category name (books N:1 categories)
SELECT b.id, b.title, c.name AS category, b.price_cents, b.stock
FROM books b
JOIN categories c ON c.id = b.category_id
ORDER BY b.id;

-- GROUP BY: number of books and total stock per category
SELECT c.name AS category, COUNT(b.id) AS books, SUM(b.stock) AS total_stock
FROM categories c
LEFT JOIN books b ON b.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;
