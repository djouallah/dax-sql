-- per (Color, Brand) of Product (and its blank row): customers reached through the sales (both
-- ways); one way, Customer is not filtered (all its rows); sales
WITH g AS (SELECT DISTINCT Color, Brand FROM Product UNION SELECT NULL, NULL),
s AS (
  SELECT p.Color, p.Brand, s.CustomerKey, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
),
m AS (
  SELECT g.Color, g.Brand,
    (SELECT NULLIF(COUNT(*), 0) FROM Customer k WHERE k.CustomerKey IN
       (SELECT CustomerKey FROM s WHERE s.Color IS NOT DISTINCT FROM g.Color AND s.Brand IS NOT DISTINCT FROM g.Brand)) AS n,
    (SELECT NULLIF(COUNT(*), 0) FROM Customer) AS n_one,
    (SELECT SUM(amt) FROM s WHERE s.Color IS NOT DISTINCT FROM g.Color AND s.Brand IS NOT DISTINCT FROM g.Brand) AS amt
  FROM g
)
SELECT * FROM m WHERE n IS NOT NULL OR n_one IS NOT NULL OR amt IS NOT NULL
ORDER BY Color NULLS FIRST, Brand NULLS FIRST
