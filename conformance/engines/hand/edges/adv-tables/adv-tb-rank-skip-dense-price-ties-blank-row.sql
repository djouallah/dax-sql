WITH a AS (SELECT ProductKey, "List Price" AS price FROM Product UNION ALL SELECT NULL, NULL),
r AS (
  SELECT ProductKey, price,
    rank() OVER (ORDER BY price DESC NULLS LAST) AS skip,
    dense_rank() OVER (ORDER BY price DESC NULLS LAST) AS dense
  FROM a
)
SELECT * FROM r ORDER BY skip, ProductKey NULLS FIRST
