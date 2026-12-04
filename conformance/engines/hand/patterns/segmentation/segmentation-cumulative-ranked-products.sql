-- Bikes, per subcategory and product: sales, dense rank by sales within the subcategory, and the sales of
-- the subcategory's products ranked at or above it.
WITH ps AS (SELECT sc.Subcategory, p.Product, sum(s.Quantity * s."Net Price") AS s
            FROM Product p JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
            JOIN Category k ON k.CategoryKey = sc.CategoryKey
            LEFT JOIN Sales s ON s.ProductKey = p.ProductKey
            WHERE k.Category = 'Bikes' GROUP BY ALL),
r AS (SELECT *, dense_rank() OVER (PARTITION BY Subcategory ORDER BY s DESC NULLS LAST) AS rk FROM ps)
SELECT Subcategory, Product, s, rk,
       (SELECT sum(b.s) FROM r b WHERE b.Subcategory = a.Subcategory AND b.rk <= a.rk)
FROM r a ORDER BY Subcategory, rk, Product
