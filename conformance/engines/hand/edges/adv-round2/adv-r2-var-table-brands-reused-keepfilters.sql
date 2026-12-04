-- per color (Product's blank row: sales of unknown products, with a blank brand): the brands whose
-- margin within that color is above 30%, their sales, and the same plus their count / 1000
WITH x AS (
  SELECT p.Color, p.Brand, p.ProductKey IS NULL AS unknown,
    x.Quantity * x."Unit Price" AS amt, x.Quantity * CAST(x."Unit Cost" AS DOUBLE) AS cost
  FROM Sales x LEFT JOIN Product p ON p.ProductKey = x.ProductKey),
cb AS (SELECT Color, Brand, SUM(amt) AS amt, SUM(cost) AS cost FROM x GROUP BY Color, Brand),
good AS (SELECT * FROM cb WHERE amt IS NOT NULL AND amt <> 0 AND (amt - COALESCE(cost, 0)) / amt > 0.3),
g AS (SELECT Color, SUM(amt) AS amt, COUNT(*) AS n FROM good GROUP BY Color),
c AS (SELECT Color FROM Product UNION SELECT NULL)
SELECT c.Color, g.amt, COALESCE(g.amt, 0) + g.n / 1000
FROM c JOIN g ON g.Color IS NOT DISTINCT FROM c.Color
ORDER BY c.Color COLLATE en_us NULLS FIRST
