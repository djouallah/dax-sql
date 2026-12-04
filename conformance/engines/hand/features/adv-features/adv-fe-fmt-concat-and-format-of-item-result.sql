-- Sales Local's format string by SELECTEDVALUE(Store[Country]); FORMAT of a blank gives "" (not blank),
-- so every country, the Direct Lake blank row of Store too, has a row
WITH c AS (SELECT "Country" FROM "Store" UNION SELECT NULL),
a AS (SELECT st."Country", sum(s."Amount") AS amt FROM "Sales" s LEFT JOIN "Store" st USING ("StoreKey") GROUP BY ALL),
f AS (
  SELECT c."Country",
    CASE WHEN a.amt IS NULL THEN ''
         WHEN c."Country" IN ('France', 'Germany') THEN format('{:,.2f}', round(a.amt, 2)::DOUBLE) || ' €'
         WHEN c."Country" = 'Japan' THEN '¥' || format('{:,.0f}', round(a.amt, 0)::DOUBLE)
         ELSE format('{:,.2f}', round(a.amt, 2)::DOUBLE) END AS txt
  FROM c LEFT JOIN a ON a."Country" IS NOT DISTINCT FROM c."Country"
)
SELECT "Country", txt, length(txt) AS len, right(txt, 1) AS last, upper(txt || ' total') AS up
FROM f ORDER BY "Country" NULLS FIRST
