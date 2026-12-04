-- Sales Local by Store, the Store's blank row (one side of Sales Store) too: the format string is
-- never blank (the default with no Country), FORMAT of a blank is an empty text.
WITH a AS (
  SELECT k.Store, k.Country, SUM(s.Amount) AS amt
  FROM (SELECT StoreKey, Store, Country FROM Store UNION ALL SELECT NULL, NULL, NULL) AS k
  LEFT JOIN Sales AS s ON s.StoreKey = k.StoreKey GROUP BY ALL
), g AS (
  SELECT *, CASE Country WHEN 'France' THEN '#,##0.00 €' WHEN 'Germany' THEN '#,##0.00 €' WHEN 'Japan' THEN '¥#,##0' ELSE '#,##0.00' END AS fmt FROM a
)
SELECT Store, amt, fmt,
  CASE WHEN amt IS NULL THEN '' ELSE CASE fmt WHEN '¥#,##0' THEN '¥' || format('{:,.0f}', round(amt, 0)) WHEN '#,##0.00 €' THEN format('{:,.2f}', round(amt, 2)) || ' €' ELSE format('{:,.2f}', round(amt, 2)) END END AS formatted
FROM g ORDER BY Store IS NOT NULL, lower(Store)
