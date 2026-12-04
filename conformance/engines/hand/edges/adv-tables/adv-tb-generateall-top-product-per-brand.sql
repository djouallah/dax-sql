-- per brand (the blank row's blank brand too), the product name with the most quantity, ties by name
WITH p AS (SELECT ProductKey, Product, Brand FROM Product UNION ALL SELECT NULL, NULL, NULL),
s AS (
  SELECT CASE WHEN ProductKey IN (SELECT ProductKey FROM Product) THEN ProductKey END AS k, Quantity
  FROM Sales
),
g AS (
  SELECT p.Brand, p.Product, SUM(s.Quantity) AS q
  FROM p LEFT JOIN s ON s.k IS NOT DISTINCT FROM p.ProductKey
  GROUP BY p.Brand, p.Product
),
r AS (
  SELECT *, row_number() OVER (PARTITION BY Brand ORDER BY q DESC NULLS LAST, Product COLLATE en_us NULLS FIRST) AS rn FROM g
)
SELECT Brand, Product FROM r WHERE rn = 1
ORDER BY Brand COLLATE en_us NULLS FIRST
