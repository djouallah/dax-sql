-- Every product and Product's blank row: the five best by sales (ties kept), and Others with the rest's sales.
WITH ps AS (SELECT ProductKey, sum(Quantity * "Net Price") AS s FROM Sales GROUP BY ALL),
t AS (SELECT p.Product, sum(ps.s) AS s FROM (SELECT Product, ProductKey FROM Product UNION ALL SELECT NULL, NULL) p LEFT JOIN ps ON ps.ProductKey = p.ProductKey GROUP BY ALL),
r AS (SELECT *, rank() OVER (ORDER BY coalesce(s, 0) DESC) AS rk FROM t)
SELECT Product, s FROM r WHERE rk <= 5
UNION ALL
SELECT 'Others', (SELECT sum(s) FROM r WHERE rk > 5)
