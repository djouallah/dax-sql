SELECT c.CategoryKey, avg(p.Price) FROM Product p LEFT JOIN Category c ON p.CategoryKey = c.CategoryKey WHERE p.Name IN ('Road Bike', 'Jersey') GROUP BY c.CategoryKey
