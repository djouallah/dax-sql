-- Owner ('*' stores): Country > City; a city's share of its country, a country's of the total
WITH st AS (SELECT * FROM Store WHERE "Owner UPN" = '*'),
f AS (SELECT st.Country, st.City, st.StoreKey, s.amt FROM st LEFT JOIN (SELECT StoreKey, SUM(Amount) AS amt FROM Sales GROUP BY ALL) s USING (StoreKey)),
g AS (SELECT Country, City, grouping(Country) = 1 AS t0, grouping(City) = 1 AS t1, SUM(amt) AS sales, COUNT(*) AS stores FROM f GROUP BY ROLLUP (Country, City)),
c AS (SELECT Country, sales AS csales FROM g WHERE t1 AND NOT t0),
t AS (SELECT sales AS tot FROM g WHERE t0)
SELECT g.Country, g.City, g.t0, g.t1, g.sales,
  CASE WHEN g.t0 THEN 1 WHEN g.t1 THEN g.sales / NULLIF(t.tot, 0) ELSE g.sales / NULLIF(c.csales, 0) END AS share,
  g.stores
FROM g CROSS JOIN t LEFT JOIN c ON c.Country IS NOT DISTINCT FROM g.Country
ORDER BY g.t0 DESC, g.Country IS NOT NULL, lower(g.Country), g.t1 DESC, g.City IS NOT NULL, lower(g.City)
