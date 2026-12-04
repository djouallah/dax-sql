-- the values of Sales[StoreKey] that find no store ("" and NULL apart); each one's lines, and with
-- CROSSFILTER BOTH the store rows reached: Store's blank row only, which the Store table leaves
-- out; LEN of a blank is blank
WITH k AS (SELECT DISTINCT StoreKey FROM Sales WHERE StoreKey IS NULL OR StoreKey NOT IN (SELECT StoreKey FROM Store))
SELECT k.StoreKey,
  k.StoreKey IS NULL AS isblank,
  COALESCE(k.StoreKey, '') = '' AS eqempty,
  COALESCE(k.StoreKey = '', false) AS stricteq,
  length(k.StoreKey) AS len,
  (SELECT NULLIF(COUNT(*), 0) FROM Sales s WHERE s.StoreKey IS NOT DISTINCT FROM k.StoreKey) AS lines,
  CAST(NULL AS BIGINT) AS reached,  -- Store's blank row only: COUNTROWS(Store) and FILTER(Store, ...) leave it out
  CAST(NULL AS BIGINT) AS blankreached
FROM k
ORDER BY k.StoreKey NULLS FIRST
