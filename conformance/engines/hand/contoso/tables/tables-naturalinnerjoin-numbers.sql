SELECT c.CategoryKey * 1 AS k, p.Name
FROM Category c JOIN (SELECT CategoryKey + 0 AS k, Name FROM Product) p ON p.k = c.CategoryKey * 1
