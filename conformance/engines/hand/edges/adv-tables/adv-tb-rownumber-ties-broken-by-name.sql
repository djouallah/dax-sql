WITH a AS (SELECT DISTINCT Product, "List Price" AS price FROM Product),
r AS (SELECT *, row_number() OVER (ORDER BY price DESC NULLS LAST, Product COLLATE en_us NULLS FIRST) AS rn FROM a)
SELECT * FROM r ORDER BY rn
