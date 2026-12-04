SELECT c.CategoryKey + 0 AS k, c.Category, p.Name
FROM Category c LEFT JOIN (SELECT CategoryKey + 0 AS k, Name FROM Product WHERE Price > 55) p ON p.k = c.CategoryKey + 0
