-- Per category (Category's blank row included, whose only product is Product's blank row): its two
-- best products (ties kept) with their sales, and an Others row with the sales of the category's
-- other products.
WITH k AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
pc AS (SELECT p.ProductKey, p.Product, sc.CategoryKey FROM Product p JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
       UNION ALL SELECT NULL, NULL, NULL),
ps AS (SELECT ProductKey, sum(Quantity * "Net Price") AS s FROM Sales GROUP BY ALL),
t AS (SELECT k.Category, pc.Product, sum(ps.s) AS s FROM k JOIN pc ON pc.CategoryKey IS NOT DISTINCT FROM k.CategoryKey LEFT JOIN ps ON ps.ProductKey = pc.ProductKey GROUP BY ALL),
r AS (SELECT *, rank() OVER (PARTITION BY Category ORDER BY coalesce(s, 0) DESC) AS rk FROM t)
SELECT Category, Product, s FROM r WHERE rk <= 2
UNION ALL
SELECT k.Category, 'Others', (SELECT sum(s) FROM r WHERE r.Category IS NOT DISTINCT FROM k.Category AND rk > 2) FROM k
