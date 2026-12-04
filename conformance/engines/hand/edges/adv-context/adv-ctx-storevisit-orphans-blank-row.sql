-- per Store[StoreKey]: visits whose key matches no store fall into Store's blank row
WITH v AS (
  SELECT st.StoreKey, v.Visitors FROM StoreVisit v LEFT JOIN Store st ON st.StoreKey = v.StoreKey
)
SELECT StoreKey, SUM(Visitors), COUNT(*) FROM v GROUP BY StoreKey
ORDER BY StoreKey NULLS FIRST
