-- Every product and Product's blank row: sales, ranked ascending (blank as 0), SKIP and DENSE.
WITH ps AS (SELECT ProductKey, sum(Quantity * "Net Price") AS s FROM Sales GROUP BY ALL),
t AS (SELECT p.Product, ps.s, coalesce(ps.s, 0) AS v FROM (SELECT DISTINCT Product, ProductKey FROM Product UNION ALL SELECT NULL, NULL) p LEFT JOIN ps ON ps.ProductKey = p.ProductKey)
SELECT Product, s, rank() OVER (ORDER BY v), dense_rank() OVER (ORDER BY v) FROM t
