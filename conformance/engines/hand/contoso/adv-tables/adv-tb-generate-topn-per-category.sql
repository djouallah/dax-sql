-- Per category (Category has its blank row, to which Product's blank row belongs), the product
-- names with the most sales (ties kept; a lone product with no sales still comes back).
WITH cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
     names AS (SELECT DISTINCT CategoryKey, Name FROM Product UNION ALL SELECT NULL, NULL),
     s AS (SELECT p.Name, sum(f.Amount) AS s FROM Sales f JOIN Product p ON p.ProductKey = f.ProductKey GROUP BY p.Name),
     r AS (SELECT c.Category, n.Name,
                  rank() OVER (PARTITION BY c.CategoryKey ORDER BY s.s DESC NULLS LAST) AS rk
           FROM cats c JOIN names n ON n.CategoryKey IS NOT DISTINCT FROM c.CategoryKey
           LEFT JOIN s ON s.Name = n.Name)
SELECT Category, Name FROM r WHERE rk = 1
ORDER BY Category NULLS FIRST
