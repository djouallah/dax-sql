-- per product: Sales Short, its format string by magnitude (blank compares as 0: #,##0) and the
-- value in it; the format string is never blank, so every product, the blank row of Product too
WITH k AS (SELECT DISTINCT Product FROM Product UNION SELECT NULL),
a AS (SELECT p.Product, SUM(s.Amount) AS amt FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey GROUP BY ALL),
f AS (
  SELECT k.Product, a.amt,
    CASE WHEN coalesce(a.amt, 0) >= 1000000 THEN '#,##0,,.0M' WHEN coalesce(a.amt, 0) >= 1000 THEN '#,##0,.0K' ELSE '#,##0' END AS fs
  FROM k LEFT JOIN a ON a.Product IS NOT DISTINCT FROM k.Product
)
SELECT Product, amt AS value, fs,
  CASE WHEN amt IS NULL THEN ''
       WHEN fs = '#,##0,,.0M' THEN format('{:,.1f}', CAST(round(amt / 1000000, 1) AS DOUBLE)) || 'M'
       WHEN fs = '#,##0,.0K' THEN format('{:,.1f}', CAST(round(amt / 1000, 1) AS DOUBLE)) || 'K'
       ELSE format('{:,.0f}', CAST(round(amt, 0) AS DOUBLE)) END AS formatted
FROM f
ORDER BY Product IS NOT NULL, lower(Product)
