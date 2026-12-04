-- the fact's StoreKey: blank and the empty string are two values; = treats blank as the empty
-- string, == and ISBLANK do not
SELECT
  NULLIF(COUNT(*) FILTER (COALESCE(StoreKey, '') = ''), 0),  -- COUNTBLANK: blank and empty
  COUNT(StoreKey),
  COUNT(DISTINCT StoreKey) + CASE WHEN bool_or(StoreKey IS NULL) THEN 1 ELSE 0 END,
  COUNT(DISTINCT StoreKey),
  COUNT(DISTINCT StoreKey) + CASE WHEN bool_or(StoreKey IS NULL) THEN 1 ELSE 0 END,
  NULLIF(COUNT(*) FILTER (COALESCE(StoreKey, '') = ''), 0),
  NULLIF(COUNT(*) FILTER (StoreKey IS NULL), 0),
  NULLIF(COUNT(*) FILTER (StoreKey IS NULL), 0),
  NULLIF(COUNT(*) FILTER (StoreKey = ''), 0)
FROM Sales
