-- per product (key, name; the blank row with the unknown keys' lines): average list price and lines;
-- the 5 lowest prices (a blank price lowest), every row tied with the 5th kept
WITH pr AS (SELECT ProductKey, Product, "List Price" AS lp FROM Product UNION ALL SELECT NULL, NULL, NULL),
m AS (
  SELECT pr.ProductKey, pr.Product, CAST(pr.lp AS DOUBLE) AS avg_lp,
    (SELECT NULLIF(COUNT(*), 0) FROM Sales AS s
     WHERE s.ProductKey = pr.ProductKey
        OR (pr.ProductKey IS NULL AND (s.ProductKey IS NULL OR s.ProductKey NOT IN (SELECT ProductKey FROM Product WHERE ProductKey IS NOT NULL)))) AS lines
  FROM pr
),
core AS (SELECT * FROM m WHERE avg_lp IS NOT NULL OR lines IS NOT NULL),
r AS (SELECT *, rank() OVER (ORDER BY avg_lp NULLS FIRST) AS rk FROM core)
SELECT ProductKey, Product, avg_lp, lines FROM r WHERE rk <= 5
ORDER BY avg_lp NULLS FIRST, ProductKey NULLS FIRST
