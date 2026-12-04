WITH fmt AS (SELECT * FROM (VALUES ('Value', 0), ('Format String', 1), ('Formatted', 2), ('Thousands', 3)) v(fmt, ord)),
c AS (SELECT "Category" FROM "Product" UNION SELECT NULL),
a AS (SELECT p."Category", sum(s."Amount")::DOUBLE AS amt, sum(s."Cost")::DOUBLE AS cost
      FROM "Sales" s LEFT JOIN "Product" p USING ("ProductKey") GROUP BY ALL),
v AS (SELECT c."Category", a.amt, CASE WHEN a.amt IS NULL OR a.amt = 0 THEN NULL ELSE (a.amt - coalesce(a.cost, 0)) / a.amt END AS m
      FROM c LEFT JOIN a ON a."Category" IS NOT DISTINCT FROM c."Category"),
f AS (SELECT *,
  CASE WHEN amt >= 1000000 THEN '#,##0,,.0M' WHEN amt >= 1000 THEN '#,##0,.0K' ELSE '#,##0' END AS sfs,
  CASE WHEN abs(coalesce(m, 0)) < 0.1 THEN '0.00%' ELSE '0%' END AS mfs FROM v),
r AS (
  SELECT fmt.fmt, fmt.ord, f."Category",
    CASE fmt.ord
      WHEN 0 THEN (amt)::VARIANT
      WHEN 1 THEN sfs::VARIANT
      WHEN 2 THEN CASE WHEN amt IS NULL THEN ''
                       WHEN sfs = '#,##0,,.0M' THEN format('{:,.1f}', round(amt / 1000000, 1)) || 'M'
                       WHEN sfs = '#,##0,.0K' THEN format('{:,.1f}', round(amt / 1000, 1)) || 'K'
                       ELSE format('{:,.0f}', round(amt, 0)) END
      WHEN 3 THEN (amt / 1000)::VARIANT END AS short,
    CASE fmt.ord
      WHEN 0 THEN (m)::VARIANT
      WHEN 1 THEN mfs::VARIANT
      WHEN 2 THEN CASE WHEN m IS NULL THEN ''
                       WHEN mfs = '0.00%' THEN format('{:.2f}', round(m * 100, 2)) || '%'
                       ELSE format('{:.0f}', round(m * 100, 0)) || '%' END
      WHEN 3 THEN (m / 1000)::VARIANT END AS mp
  FROM fmt CROSS JOIN f
)
SELECT * FROM r WHERE short IS NOT NULL OR mp IS NOT NULL ORDER BY ord, "Category" NULLS FIRST
