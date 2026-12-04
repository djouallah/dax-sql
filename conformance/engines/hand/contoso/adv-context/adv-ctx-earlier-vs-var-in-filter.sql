-- Per product: products at least as dear (EARLIER and the variable), and every product (inner row against itself).
SELECT p.*,
  (SELECT NULLIF(COUNT(*), 0) FROM Product q WHERE q.Price >= p.Price),
  (SELECT NULLIF(COUNT(*), 0) FROM Product q WHERE q.Price >= p.Price),
  (SELECT NULLIF(COUNT(*), 0) FROM Product q WHERE q.Price >= q.Price)
FROM Product p ORDER BY p.ProductKey
