-- Signed In France: the one visible country is selected at every row, the total too
WITH st AS (SELECT * FROM Store WHERE lower(Country) = 'france'),
f AS (SELECT st.City, st.Country, s.Amount FROM st LEFT JOIN Sales s USING (StoreKey)),
g AS (SELECT City, grouping(City) = 1 AS t, SUM(Amount)::DOUBLE AS v, CASE WHEN COUNT(DISTINCT Country) = 1 THEN MIN(Country) END AS country FROM f GROUP BY ROLLUP (City)),
r AS (SELECT *, CASE WHEN lower(country) IN ('france', 'germany') THEN '#,##0.00 €' WHEN lower(country) = 'japan' THEN '¥#,##0' ELSE '#,##0.00' END AS lfmt FROM g)
SELECT City, t, country, lfmt,
  CASE WHEN v IS NULL THEN ''
       WHEN lfmt = '#,##0.00 €' THEN format('{:,.2f}', round(v, 2)) || ' €'
       WHEN lfmt = '¥#,##0' THEN '¥' || format('{:,.0f}', round(v))
       ELSE format('{:,.2f}', round(v, 2)) END AS formatted
FROM r
ORDER BY t DESC, City IS NOT NULL, lower(City)
