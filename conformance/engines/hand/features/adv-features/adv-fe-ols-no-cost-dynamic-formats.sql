-- By country: Sales Local formatted with its country's format; Sales Short's format by size
WITH st AS (SELECT StoreKey, Country FROM Store UNION ALL SELECT NULL, NULL),
g AS (SELECT st.Country, SUM(s.Amount)::DOUBLE AS v FROM st LEFT JOIN Sales s USING (StoreKey) GROUP BY ALL),
r AS (SELECT Country, v,
  CASE WHEN v >= 1000000 THEN '#,##0,,.0M' WHEN v >= 1000 THEN '#,##0,.0K' ELSE '#,##0' END AS sfmt FROM g)
SELECT Country,
  CASE WHEN v IS NULL THEN ''
       WHEN lower(Country) IN ('france', 'germany') THEN format('{:,.2f}', round(v, 2)) || ' €'
       WHEN lower(Country) = 'japan' THEN '¥' || format('{:,.0f}', round(v))
       ELSE format('{:,.2f}', round(v, 2)) END AS local,
  CASE WHEN v IS NULL THEN ''
       WHEN v >= 1000000 THEN format('{:,.1f}', round(v / 1000000, 1)) || 'M'
       WHEN v >= 1000 THEN format('{:,.1f}', round(v / 1000, 1)) || 'K'
       ELSE format('{:,.0f}', round(v)) END AS short,
  sfmt
FROM r
ORDER BY Country IS NOT NULL, lower(Country)
