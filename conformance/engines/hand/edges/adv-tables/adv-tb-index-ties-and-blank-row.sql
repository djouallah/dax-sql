-- the first three (name, price) pairs of ALL by price ascending (blank first), ties by name
WITH a AS (SELECT DISTINCT Product, "List Price" AS price FROM (SELECT Product, "List Price" FROM Product UNION ALL SELECT NULL, NULL)),
r AS (SELECT *, row_number() OVER (ORDER BY price ASC NULLS FIRST, Product COLLATE en_us NULLS FIRST) AS rn FROM a)
SELECT Product, price FROM r WHERE rn <= 3 ORDER BY rn
