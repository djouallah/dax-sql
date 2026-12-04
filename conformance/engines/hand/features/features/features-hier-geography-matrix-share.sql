-- Country > City > Store with subtotals; the share of each cell in its parent level's total
WITH f AS (
  SELECT st.Country, st.City, st.Store, s.Amount
  FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
), g AS (
  SELECT Country, City, Store, grouping(Country) = 1 AS t0, grouping(City) = 1 AS t1, grouping(Store) = 1 AS t2, SUM(Amount) AS sales
  FROM f GROUP BY ROLLUP (Country, City, Store)
)
SELECT g.Country, g.City, g.Store, g.t0, g.t1, g.t2, g.sales,
  CASE
    WHEN NOT g.t2 THEN g.sales / (SELECT SUM(Amount) FROM f WHERE f.Country IS NOT DISTINCT FROM g.Country AND f.City IS NOT DISTINCT FROM g.City)
    WHEN NOT g.t1 THEN g.sales / (SELECT SUM(Amount) FROM f WHERE f.Country IS NOT DISTINCT FROM g.Country)
    WHEN NOT g.t0 THEN g.sales / (SELECT SUM(Amount) FROM f)
    ELSE 1 END AS share
FROM g
ORDER BY g.t0 DESC, g.Country IS NOT NULL, lower(g.Country), g.t1 DESC, g.City IS NOT NULL, lower(g.City), g.t2 DESC, g.Store IS NOT NULL, lower(g.Store)
