-- the sales on the snowflake: unknown stores reach Store's blank row, then Country's and Region's;
-- unknown products Product's blank row (the blank brand). By region: over its stores, the sum of the
-- best brand's average yearly margin; and the region's margin
WITH f AS (
  SELECT r.Region, st.StoreKey AS sk, p.Brand, d.Year,
         x.Quantity * x."Unit Price" AS amt, x.Quantity * x."Unit Cost" AS cost
  FROM Sales x
  LEFT JOIN Store st ON st.StoreKey = x.StoreKey
  LEFT JOIN Country c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = c.RegionKey
  LEFT JOIN Product p ON p.ProductKey = x.ProductKey
  LEFT JOIN "Date" d ON d."Date" = x."Order Date"),
-- per store, brand and year: the margin
sby AS (
  SELECT Region, sk, Brand, Year, COALESCE(SUM(amt), 0) - COALESCE(SUM(cost), 0) AS margin
  FROM f GROUP BY ALL),
sb AS (SELECT Region, sk, Brand, AVG(margin) AS a FROM sby GROUP BY ALL),
s AS (SELECT Region, sk, MAX(a) AS mx FROM sb GROUP BY ALL),
n AS (SELECT Region, SUM(mx) AS nested FROM s GROUP BY ALL),
t AS (SELECT Region, COALESCE(SUM(amt), 0) - COALESCE(SUM(cost), 0) AS margin FROM f GROUP BY ALL)
SELECT t.Region, n.nested, t.margin
FROM t LEFT JOIN n ON n.Region IS NOT DISTINCT FROM t.Region
ORDER BY t.Region NULLS FIRST
