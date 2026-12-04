-- Format (StoreProfile; through the both-directions one-to-one it filters Store and so Sales) by
-- Brand (Product; it filters Sales only): Stores and Profiles do not see the brand, so every
-- format meets every brand (the blank rows too: Store's keys with no profile under the blank
-- format, the products of no brand and sales of no product under the blank brand)
WITH formats AS (
  -- each profile's format; stores with no profile in the blank row of StoreProfile
  SELECT st.StoreKey, sp.Format, sp.StoreKey IS NOT NULL AS has_profile
  FROM Store AS st LEFT JOIN StoreProfile AS sp ON sp.StoreKey = st.StoreKey
  UNION ALL
  SELECT sp.StoreKey, sp.Format, true FROM StoreProfile AS sp
  WHERE NOT EXISTS (SELECT 1 FROM Store AS st WHERE st.StoreKey = sp.StoreKey)
), fvals AS (
  SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL
), bvals AS (
  SELECT DISTINCT Brand FROM Product UNION SELECT NULL
), f AS (
  SELECT v.Format,
    nullif(COUNT(DISTINCT st.StoreKey), 0) AS stores,
    nullif((SELECT COUNT(*) FROM StoreProfile AS sp WHERE sp.Format IS NOT DISTINCT FROM v.Format), 0) AS profiles
  FROM fvals AS v LEFT JOIN formats AS x ON x.Format IS NOT DISTINCT FROM v.Format
  LEFT JOIN Store AS st ON st.StoreKey = x.StoreKey
  GROUP BY v.Format
), sl AS (
  -- each sale's format (sales of no store: Store's blank row, in no profile: the blank format)
  -- and brand
  SELECT sp.Format, p.Brand
  FROM Sales AS s
  LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
  LEFT JOIN StoreProfile AS sp ON sp.StoreKey = st.StoreKey
  LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
)
SELECT f.Format, b.Brand,
  (SELECT nullif(COUNT(*), 0) FROM sl WHERE sl.Format IS NOT DISTINCT FROM f.Format AND sl.Brand IS NOT DISTINCT FROM b.Brand) AS lines,
  f.stores, f.profiles
FROM f CROSS JOIN bvals AS b
WHERE lines IS NOT NULL OR f.stores IS NOT NULL OR f.profiles IS NOT NULL
ORDER BY f.Format NULLS FIRST, b.Brand NULLS FIRST
