-- Country > City > Store with subtotals; Level is never blank, so every node of Store is there,
-- its blank row (one side of Sales Store) too; COUNTROWS(Store) counts the stores under the node.
WITH dim AS (SELECT Country, City, Store FROM Store UNION ALL SELECT NULL, NULL, NULL),
f AS (SELECT st.Country, st.City, st.Store, s.Amount FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey),
r AS (
  SELECT d.Country, d.City, d.Store, false AS t0, false AS t1, false AS t2, 'Store' AS lvl,
    (SELECT nullif(count(*), 0) FROM Store AS x WHERE x.Country IS NOT DISTINCT FROM d.Country AND x.City IS NOT DISTINCT FROM d.City AND x.Store IS NOT DISTINCT FROM d.Store) AS n,
    (SELECT SUM(Amount) FROM f WHERE f.Country IS NOT DISTINCT FROM d.Country AND f.City IS NOT DISTINCT FROM d.City AND f.Store IS NOT DISTINCT FROM d.Store) AS amt
  FROM (SELECT DISTINCT * FROM dim) AS d
  UNION ALL
  SELECT d.Country, d.City, NULL, false, false, true, 'City',
    (SELECT nullif(count(*), 0) FROM Store AS x WHERE x.Country IS NOT DISTINCT FROM d.Country AND x.City IS NOT DISTINCT FROM d.City),
    (SELECT SUM(Amount) FROM f WHERE f.Country IS NOT DISTINCT FROM d.Country AND f.City IS NOT DISTINCT FROM d.City)
  FROM (SELECT DISTINCT Country, City FROM dim) AS d
  UNION ALL
  SELECT d.Country, NULL, NULL, false, true, true, 'Country',
    (SELECT nullif(count(*), 0) FROM Store AS x WHERE x.Country IS NOT DISTINCT FROM d.Country),
    (SELECT SUM(Amount) FROM f WHERE f.Country IS NOT DISTINCT FROM d.Country)
  FROM (SELECT DISTINCT Country FROM dim) AS d
  UNION ALL
  SELECT NULL, NULL, NULL, true, true, true, 'Total', (SELECT count(*) FROM Store), (SELECT SUM(Amount) FROM f)
)
SELECT Country, City, Store, t0, t1, t2, lvl, n, amt FROM r
ORDER BY t0 DESC, Country IS NOT NULL, lower(Country), t1 DESC, City IS NOT NULL, lower(City), t2 DESC, Store IS NOT NULL, lower(Store)
