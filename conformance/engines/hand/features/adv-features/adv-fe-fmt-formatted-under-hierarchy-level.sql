-- Formatted: Sales Local's format string by SELECTEDVALUE(Store[Country]) (the default on the grand total),
-- Sales Short's by its own value; FORMAT of a blank is "" (not blank), so the blank row of Store has rows
WITH st AS (SELECT "StoreKey", "Country", "City" FROM "Store" UNION ALL SELECT NULL, NULL, NULL),
s AS (SELECT "StoreKey", sum("Amount")::DOUBLE AS amt FROM "Sales" GROUP BY ALL),
j AS (SELECT st."Country", st."City", s.amt FROM st LEFT JOIN s USING ("StoreKey")),
g AS (
  SELECT "Country", "City", grouping("Country") = 1 AS t0, grouping("City") = 1 AS t1, sum(amt) AS amt
  FROM j GROUP BY ROLLUP ("Country", "City")
)
SELECT "Country", "City", t0, t1,
  CASE WHEN amt IS NULL THEN ''
       WHEN "Country" IN ('France', 'Germany') THEN format('{:,.2f}', round(amt, 2)) || ' €'
       WHEN "Country" = 'Japan' THEN '¥' || format('{:,.0f}', round(amt, 0))
       ELSE format('{:,.2f}', round(amt, 2)) END AS local,
  CASE WHEN amt IS NULL THEN ''
       WHEN amt >= 1000000 THEN format('{:,.1f}', round(amt / 1000000, 1)) || 'M'
       WHEN amt >= 1000 THEN format('{:,.1f}', round(amt / 1000, 1)) || 'K'
       ELSE format('{:,.0f}', round(amt, 0)) END AS short
FROM g
ORDER BY t0 DESC, "Country" NULLS FIRST, t1 DESC, "City" NULLS FIRST
