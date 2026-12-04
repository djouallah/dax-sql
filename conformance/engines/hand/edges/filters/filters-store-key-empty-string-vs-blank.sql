-- VALUES(Store[StoreKey]) with Store's blank row (NULL), which takes the sales whose key no store has
-- (the unknown key, "" and NULL); per key: lines, lines whose Sales key = "" (a blank equals ""),
-- == "" (strict), ISBLANK and == BLANK() (only the NULL)
WITH k AS (SELECT StoreKey FROM Store UNION ALL SELECT NULL),
s AS (
  SELECT CASE WHEN s.StoreKey IN (SELECT StoreKey FROM Store) THEN s.StoreKey END AS k, s.StoreKey AS raw
  FROM Sales AS s
)
SELECT k.StoreKey,
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.k IS NOT DISTINCT FROM k.StoreKey),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.k IS NOT DISTINCT FROM k.StoreKey AND COALESCE(s.raw, '') = ''),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.k IS NOT DISTINCT FROM k.StoreKey AND s.raw = ''),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.k IS NOT DISTINCT FROM k.StoreKey AND s.raw IS NULL),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.k IS NOT DISTINCT FROM k.StoreKey AND s.raw IS NULL)
FROM k
ORDER BY k.StoreKey NULLS FIRST
