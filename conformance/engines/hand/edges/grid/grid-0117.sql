-- per StoreKey plus the grand total (StoreKey blank, last)
SELECT StoreKey, v FROM (
  SELECT t.StoreKey, SUM(t.Target) AS v, 0 AS lvl FROM Target AS t GROUP BY t.StoreKey
  UNION ALL
  SELECT NULL, SUM(t.Target), 1 FROM Target AS t
) AS u
ORDER BY (StoreKey IS NULL), StoreKey, lvl
