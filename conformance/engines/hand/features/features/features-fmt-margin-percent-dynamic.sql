-- per subcategory: Margin % (DIVIDE: blank on no sales), its format string from its own value (blank
-- is 0: 0.00%) and the value in it; the format string is never blank, so every subcategory, the
-- blank row of Product too
WITH k AS (SELECT DISTINCT Subcategory FROM Product UNION SELECT NULL),
a AS (SELECT p.Subcategory, SUM(s.Amount) AS amt, SUM(s.Cost) AS cost FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey GROUP BY ALL),
v AS (
  SELECT k.Subcategory, CASE WHEN coalesce(a.amt, 0) = 0 THEN NULL ELSE CAST(a.amt - coalesce(a.cost, 0) AS DOUBLE) / CAST(a.amt AS DOUBLE) END AS m
  FROM k LEFT JOIN a ON a.Subcategory IS NOT DISTINCT FROM k.Subcategory
), f AS (SELECT *, CASE WHEN abs(coalesce(m, 0)) < 0.1 THEN '0.00%' ELSE '0%' END AS fs FROM v)
SELECT Subcategory, m, fs,
  CASE WHEN m IS NULL THEN ''
       WHEN fs = '0.00%' THEN format('{:.2f}', round(CAST(m * 100 AS DECIMAL(38, 10)), 2)::DOUBLE) || '%'
       ELSE format('{:.0f}', round(CAST(m * 100 AS DECIMAL(38, 10)), 0)::DOUBLE) || '%' END AS formatted
FROM f
ORDER BY Subcategory IS NOT NULL, lower(Subcategory)
