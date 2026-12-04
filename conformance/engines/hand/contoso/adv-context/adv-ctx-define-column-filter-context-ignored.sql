-- Units per product: its quantity over all sales (the query's year filter does not reach a column).
-- Grouped by Units (the product table's blank row has a blank Units): products (Year does not
-- filter Product) and 2023 sales.
WITH u AS (SELECT p.ProductKey, (SELECT SUM(Qty) FROM Sales s WHERE s.ProductKey = p.ProductKey) AS units FROM Product p),
g AS (SELECT DISTINCT units FROM u UNION SELECT NULL),
m AS (
  SELECT g.units,
    (SELECT NULLIF(COUNT(*), 0) FROM u WHERE u.units IS NOT DISTINCT FROM g.units) AS n,
    (SELECT SUM(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate LEFT JOIN u ON u.ProductKey = s.ProductKey
      WHERE d."Year" = 2023 AND u.units IS NOT DISTINCT FROM g.units) AS amt
  FROM g)
SELECT * FROM m WHERE n IS NOT NULL OR amt IS NOT NULL ORDER BY units NULLS FIRST
