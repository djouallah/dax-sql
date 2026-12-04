-- the Formatted item over Sales Local and Margin %, per country and a total: each the value in its
-- own format string (Sales Local's by the country, Margin %'s by its value); FORMAT of a blank is ""
-- (not blank), so every Store country, the blank row too
WITH k AS (SELECT DISTINCT Country FROM Store UNION SELECT NULL),
a AS (SELECT st.Country, SUM(s.Amount) AS amt, SUM(s.Cost) AS cost FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey GROUP BY ALL),
c AS (
  SELECT k.Country, false AS t, a.amt, a.cost FROM k LEFT JOIN a ON a.Country IS NOT DISTINCT FROM k.Country
  UNION ALL SELECT NULL, true, SUM(Amount), SUM(Cost) FROM Sales
), f AS (
  SELECT *, CASE WHEN t THEN '#,##0.00' ELSE CASE Country WHEN 'France' THEN '#,##0.00 €' WHEN 'Germany' THEN '#,##0.00 €' WHEN 'Japan' THEN '¥#,##0' ELSE '#,##0.00' END END AS fs,
    CASE WHEN coalesce(amt, 0) = 0 THEN NULL ELSE CAST(amt - coalesce(cost, 0) AS DOUBLE) / CAST(amt AS DOUBLE) END AS m
  FROM c
), g AS (SELECT *, CASE WHEN abs(coalesce(m, 0)) < 0.1 THEN '0.00%' ELSE '0%' END AS mfs FROM f)
SELECT Country, t,
  CASE WHEN amt IS NULL THEN ''
       WHEN fs = '¥#,##0' THEN '¥' || format('{:,.0f}', CAST(round(amt, 0) AS DOUBLE))
       WHEN fs = '#,##0.00 €' THEN format('{:,.2f}', CAST(round(amt, 2) AS DOUBLE)) || ' €'
       ELSE format('{:,.2f}', CAST(round(amt, 2) AS DOUBLE)) END AS local_,
  CASE WHEN m IS NULL THEN ''
       WHEN mfs = '0.00%' THEN format('{:.2f}', round(CAST(m * 100 AS DECIMAL(38, 10)), 2)::DOUBLE) || '%'
       ELSE format('{:.0f}', round(CAST(m * 100 AS DECIMAL(38, 10)), 0)::DOUBLE) || '%' END AS margin
FROM g
ORDER BY t DESC, Country IS NOT NULL, lower(Country)
