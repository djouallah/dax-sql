-- FORMAT with fixed format strings; the item Formatted with Sales Local's format string by country
WITH c AS (SELECT "Country" FROM "Store" UNION SELECT NULL),
a AS (SELECT st."Country", sum(s."Amount") AS amt FROM "Sales" s LEFT JOIN "Store" st USING ("StoreKey") GROUP BY ALL),
j AS (SELECT c."Country", a.amt FROM c LEFT JOIN a ON a."Country" IS NOT DISTINCT FROM c."Country")
SELECT "Country",
  CASE WHEN amt IS NULL THEN '' ELSE format('{:,.2f}', round(amt, 2)::DOUBLE) || ' €' END AS euro,
  CASE WHEN amt IS NULL THEN '' ELSE '¥' || format('{:,.0f}', round(amt, 0)::DOUBLE) END AS yen,
  CASE WHEN amt IS NULL THEN '' ELSE format('{:,.1f}', round(amt / 1000, 1)::DOUBLE) || 'K' END AS k,
  CASE WHEN amt IS NULL THEN '' ELSE format('{:,.1f}', round(amt / 1000000, 1)::DOUBLE) || 'M' END AS m,
  CASE WHEN amt IS NULL THEN ''
       WHEN "Country" IN ('France', 'Germany') THEN format('{:,.2f}', round(amt, 2)::DOUBLE) || ' €'
       WHEN "Country" = 'Japan' THEN '¥' || format('{:,.0f}', round(amt, 0)::DOUBLE)
       ELSE format('{:,.2f}', round(amt, 2)::DOUBLE) END AS item
FROM j ORDER BY "Country" NULLS FIRST
