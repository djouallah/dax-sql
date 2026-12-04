SELECT c.CategoryKey, p.ProductKey, count(*) FROM Product p LEFT JOIN Category c ON p.CategoryKey = c.CategoryKey GROUP BY c.CategoryKey, p.ProductKey
