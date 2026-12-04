SELECT c.CategoryKey, avg(p.Price)
FROM Product p JOIN Category c ON p.CategoryKey = c.CategoryKey
WHERE c.Category IS NOT NULL AND c.Category <> '' GROUP BY c.CategoryKey
