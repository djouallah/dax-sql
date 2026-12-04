SELECT c.CategoryKey, p.Name, count(*)
FROM Product p LEFT JOIN Category c ON p.CategoryKey = c.CategoryKey GROUP BY c.CategoryKey, p.Name
