-- ORDER BY v DESC (blank last), StoreKey (blank first)
SELECT t.StoreKey, SUM(t.Target) AS v
FROM Target AS t
GROUP BY t.StoreKey
ORDER BY v DESC NULLS LAST, t.StoreKey ASC NULLS FIRST
