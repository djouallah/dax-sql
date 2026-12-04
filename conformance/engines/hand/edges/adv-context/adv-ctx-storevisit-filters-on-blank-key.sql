-- visits whose store key matches no store (blank, empty text, unknown) belong to Store's blank row,
-- which ISBLANK, = "" and TREATAS(BLANK()) select; == "" selects no store
WITH v AS (
  SELECT v.Visitors, v.StoreKey, st.StoreKey AS sk FROM StoreVisit v LEFT JOIN Store st ON st.StoreKey = v.StoreKey
)
SELECT
  SUM(Visitors) FILTER (WHERE sk IS NULL),
  SUM(Visitors) FILTER (WHERE sk IS NULL OR sk = ''),
  SUM(Visitors) FILTER (WHERE sk = ''),
  SUM(Visitors) FILTER (WHERE sk IS NULL),
  SUM(Visitors) FILTER (WHERE StoreKey IS NULL)
FROM v
