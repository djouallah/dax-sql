-- Owner ('*' stores): Sales Local's format follows the one country in context (the default at the
-- total of two), Sales Short's its size
WITH st AS (SELECT * FROM Store WHERE "Owner UPN" = '*'),
f AS (SELECT st.Country, s.Amount FROM st LEFT JOIN Sales s USING (StoreKey)),
g AS (SELECT Country, grouping(Country) = 1 AS t, SUM(Amount)::DOUBLE AS v, COUNT(DISTINCT Country) AS nc, MIN(Country) AS c1 FROM f GROUP BY ROLLUP (Country)),
r AS (SELECT *, CASE WHEN nc = 1 AND lower(c1) IN ('france', 'germany') THEN '#,##0.00 €' WHEN nc = 1 AND lower(c1) = 'japan' THEN '¥#,##0' ELSE '#,##0.00' END AS lfmt FROM g)
SELECT Country, t, lfmt,
  CASE WHEN v IS NULL THEN ''
       WHEN lfmt = '#,##0.00 €' THEN format('{:,.2f}', round(v, 2)) || ' €'
       WHEN lfmt = '¥#,##0' THEN '¥' || format('{:,.0f}', round(v))
       ELSE format('{:,.2f}', round(v, 2)) END AS formatted,
  CASE WHEN v IS NULL THEN ''
       WHEN v >= 1000000 THEN format('{:,.1f}', round(v / 1000000, 1)) || 'M'
       WHEN v >= 1000 THEN format('{:,.1f}', round(v / 1000, 1)) || 'K'
       ELSE format('{:,.0f}', round(v)) END AS short
FROM r
ORDER BY t DESC, Country IS NOT NULL, lower(Country)
