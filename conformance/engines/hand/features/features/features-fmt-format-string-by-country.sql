-- per country and a total: Sales Local, its format string (by the one country in context, the
-- default with none) and the value in it; the format string is never blank, so every Store country,
-- the blank row too
WITH k AS (SELECT DISTINCT Country FROM Store UNION SELECT NULL),
a AS (SELECT st.Country, SUM(s.Amount) AS amt FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey GROUP BY ALL),
c AS (
  SELECT k.Country, false AS t, a.amt FROM k LEFT JOIN a ON a.Country IS NOT DISTINCT FROM k.Country
  UNION ALL SELECT NULL, true, SUM(Amount) FROM Sales
), f AS (
  SELECT *, CASE WHEN t THEN '#,##0.00' ELSE CASE Country WHEN 'France' THEN '#,##0.00 €' WHEN 'Germany' THEN '#,##0.00 €' WHEN 'Japan' THEN '¥#,##0' ELSE '#,##0.00' END END AS fs
  FROM c
)
SELECT Country, t, amt AS value, fs,
  CASE WHEN amt IS NULL THEN ''
       WHEN fs = '¥#,##0' THEN '¥' || format('{:,.0f}', CAST(round(amt, 0) AS DOUBLE))
       WHEN fs = '#,##0.00 €' THEN format('{:,.2f}', CAST(round(amt, 2) AS DOUBLE)) || ' €'
       ELSE format('{:,.2f}', CAST(round(amt, 2) AS DOUBLE)) END AS formatted
FROM f
ORDER BY t DESC, Country IS NOT NULL, lower(Country)
