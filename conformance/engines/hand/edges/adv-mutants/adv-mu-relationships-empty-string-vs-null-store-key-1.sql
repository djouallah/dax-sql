-- by Store[StoreKey] (and Store's blank row, where the sales and visits of a key no store has
-- land: an unknown key, "" or NULL): lines, visitors and visit rows; a row with all blank dropped
WITH keys AS (
  SELECT StoreKey FROM Store UNION ALL SELECT NULL
), s AS (
  SELECT st.StoreKey FROM Sales AS x LEFT JOIN Store AS st ON st.StoreKey = x.StoreKey
), v AS (
  SELECT st.StoreKey, x.Visitors FROM StoreVisit AS x LEFT JOIN Store AS st ON st.StoreKey = x.StoreKey
), r AS (
  SELECT k.StoreKey,
    (SELECT nullif(COUNT(*), 0) FROM s WHERE s.StoreKey IS NOT DISTINCT FROM k.StoreKey) AS lines,
    (SELECT SUM(Visitors) FROM v WHERE v.StoreKey IS NOT DISTINCT FROM k.StoreKey) AS visitors,
    (SELECT nullif(COUNT(*), 0) FROM v WHERE v.StoreKey IS NOT DISTINCT FROM k.StoreKey) AS visit_rows
  FROM keys AS k
)
SELECT * FROM r
WHERE lines IS NOT NULL OR visitors IS NOT NULL OR visit_rows IS NOT NULL
ORDER BY StoreKey NULLS FIRST
