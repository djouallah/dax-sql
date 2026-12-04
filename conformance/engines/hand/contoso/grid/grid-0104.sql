SELECT c.CategoryKey, avg(p.Price)
FROM Product p LEFT JOIN Category c ON p.CategoryKey = c.CategoryKey
WHERE coalesce(p.CategoryKey, 0) < 1 GROUP BY c.CategoryKey
