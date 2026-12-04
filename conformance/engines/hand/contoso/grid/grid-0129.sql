SELECT c.CategoryKey, avg(p.Price) FROM Product p LEFT JOIN Category c ON p.CategoryKey = c.CategoryKey GROUP BY c.CategoryKey
