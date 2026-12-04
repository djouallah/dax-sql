-- by Country[Country] (with Country's blank row: sales of unknown stores): M2 the average over the
-- brands (Product's blank row among them) of Margin %; REMOVEFILTERS(Store) removes Store's expanded
-- table, Country with it, so M3 is M2 over all sales; M4 = M2 - M3; dense rank of M4, descending,
-- among every country's (blank row included)
WITH f AS (
  SELECT c.Country, p.Brand, x.Quantity * x."Unit Price" AS amt, x.Quantity * x."Unit Cost" AS cost
  FROM Sales x
  LEFT JOIN Store st ON st.StoreKey = x.StoreKey
  LEFT JOIN Country c ON c.CountryKey = st.CountryKey
  LEFT JOIN Product p ON p.ProductKey = x.ProductKey),
cb AS (SELECT Country, Brand, (SUM(amt) - COALESCE(SUM(cost), 0)) / NULLIF(SUM(amt), 0) AS m1 FROM f GROUP BY ALL),
cm AS (SELECT Country, AVG(m1) AS m2 FROM cb GROUP BY ALL),
ab AS (SELECT Brand, (SUM(amt) - COALESCE(SUM(cost), 0)) / NULLIF(SUM(amt), 0) AS m1 FROM f GROUP BY ALL),
m3 AS (SELECT AVG(m1) AS m3 FROM ab),
g AS (SELECT DISTINCT Country FROM Country UNION SELECT NULL),
r AS (
  SELECT g.Country, cm.m2, COALESCE(cm.m2, 0) - m3.m3 AS m4
  FROM g LEFT JOIN cm ON cm.Country IS NOT DISTINCT FROM g.Country CROSS JOIN m3)
SELECT Country, m2, m4, DENSE_RANK() OVER (ORDER BY m4 DESC)
FROM r
ORDER BY Country NULLS FIRST
