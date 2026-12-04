-- predicates on the fact key: = BLANK() and LEN = 0 take blank and "" alike; ISBLANK only the
-- missing key; == "" and IN {""} only ""
SELECT
  (SELECT nullif(COUNT(*), 0) FROM Sales WHERE coalesce(StoreKey, '') = ''),
  (SELECT nullif(COUNT(*), 0) FROM Sales WHERE StoreKey IS NULL),
  (SELECT nullif(COUNT(*), 0) FROM Sales WHERE StoreKey = ''),
  (SELECT nullif(COUNT(*), 0) FROM Sales WHERE length(coalesce(StoreKey, '')) = 0),
  (SELECT nullif(COUNT(*), 0) FROM Sales WHERE StoreKey = '')
