-- Every product and Product's blank row with its sales: RANK DENSE ascending blanks last, SKIP ascending blanks first.
WITH ps AS (SELECT ProductKey, sum(Quantity * "Net Price") AS s FROM Sales GROUP BY ALL),
t AS (SELECT p.Product, ps.s FROM (SELECT DISTINCT Product, ProductKey FROM Product UNION ALL SELECT NULL, NULL) p LEFT JOIN ps ON ps.ProductKey = p.ProductKey)
SELECT Product, s, dense_rank() OVER (ORDER BY s ASC NULLS LAST), rank() OVER (ORDER BY s ASC NULLS FIRST) FROM t
