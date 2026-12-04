-- Sales Short's format string by its value (a blank is below 1000: never blank), so the blank row
-- of Product (one side of Sales Product) is there; FORMAT of a blank is an empty text.
WITH r AS (
  SELECT k.Category, false AS t, SUM(s.Amount) AS amt
  FROM (SELECT DISTINCT Category FROM Product UNION ALL SELECT NULL) AS k
  LEFT JOIN (SELECT p.Category, s.Amount FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey) AS s
    ON s.Category IS NOT DISTINCT FROM k.Category GROUP BY ALL
  UNION ALL SELECT NULL, true, SUM(Amount) FROM Sales
)
SELECT Category, t,
  CASE WHEN amt >= 1000000 THEN '#,##0,,.0M' WHEN amt >= 1000 THEN '#,##0,.0K' ELSE '#,##0' END AS fmt,
  CASE WHEN amt IS NULL THEN '' WHEN amt >= 1000000 THEN format('{:,.1f}', round(amt / 1000000, 1)) || 'M' WHEN amt >= 1000 THEN format('{:,.1f}', round(amt / 1000, 1)) || 'K' ELSE format('{:,.0f}', round(amt, 0)) END AS formatted
FROM r ORDER BY t DESC, Category IS NOT NULL, lower(Category)
