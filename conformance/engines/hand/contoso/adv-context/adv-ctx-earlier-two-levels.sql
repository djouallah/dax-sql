-- Per product p: over the products q of p's category, the products cheaper than both q and p.
SELECT p.*,
  (SELECT SUM((SELECT NULLIF(COUNT(*), 0) FROM Product r WHERE r.Price < q.Price AND r.Price < p.Price))
     FROM Product q WHERE q.CategoryKey = p.CategoryKey)
FROM Product p ORDER BY p.ProductKey
