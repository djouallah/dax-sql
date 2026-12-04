-- per Product name (rows of one name merge; the blank name with the blank row): sales, lines, count
-- of product keys, a total
WITH pr AS (SELECT ProductKey, Product FROM Product UNION ALL SELECT NULL, NULL),
f AS (
  SELECT p.Product, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
),
cells AS (SELECT DISTINCT Product, false AS t0 FROM pr UNION ALL SELECT NULL, true),
m AS (
  SELECT c.Product, c.t0,
    (SELECT SUM(amt) FROM f WHERE c.t0 OR f.Product IS NOT DISTINCT FROM c.Product) AS amt,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE c.t0 OR f.Product IS NOT DISTINCT FROM c.Product) AS lines,
    (SELECT NULLIF(COUNT(ProductKey), 0) FROM pr WHERE c.t0 OR pr.Product IS NOT DISTINCT FROM c.Product) AS n
  FROM cells AS c
)
SELECT * FROM m WHERE amt IS NOT NULL OR lines IS NOT NULL OR n IS NOT NULL
ORDER BY t0 DESC, amt DESC NULLS LAST, Product COLLATE en_us NULLS FIRST
