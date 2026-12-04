-- by Store[Store] (and Store's blank row: the lines and visits of a key no store has, "" and NULL
-- too): lines, visitors and visits; a row with all blank dropped
WITH names AS (
  SELECT DISTINCT Store FROM Store UNION SELECT NULL
), s AS (
  SELECT st.Store FROM Sales AS x LEFT JOIN Store AS st ON st.StoreKey = x.StoreKey
), v AS (
  SELECT st.Store, x.Visitors FROM StoreVisit AS x LEFT JOIN Store AS st ON st.StoreKey = x.StoreKey
), r AS (
  SELECT n.Store,
    (SELECT nullif(COUNT(*), 0) FROM s WHERE s.Store IS NOT DISTINCT FROM n.Store) AS lines,
    (SELECT SUM(Visitors) FROM v WHERE v.Store IS NOT DISTINCT FROM n.Store) AS visitors,
    (SELECT nullif(COUNT(*), 0) FROM v WHERE v.Store IS NOT DISTINCT FROM n.Store) AS visits
  FROM names AS n
)
SELECT * FROM r
WHERE lines IS NOT NULL OR visitors IS NOT NULL OR visits IS NOT NULL
ORDER BY Store IS NOT NULL, strip_accents(lower(Store)), Store
