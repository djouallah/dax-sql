-- Per category: the geometric mean of its products' prices and of its sales' quantities.
WITH g AS (SELECT p.CategoryKey, exp(avg(ln(p.Price))) AS gp FROM Product p GROUP BY p.CategoryKey),
q AS (SELECT p.CategoryKey, exp(avg(ln(s.Qty))) AS gq FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.CategoryKey)
SELECT c.Category, g.gp, q.gq
FROM Category c LEFT JOIN g ON g.CategoryKey = c.CategoryKey LEFT JOIN q ON q.CategoryKey = c.CategoryKey
WHERE g.gp IS NOT NULL OR q.gq IS NOT NULL
ORDER BY c.Category
