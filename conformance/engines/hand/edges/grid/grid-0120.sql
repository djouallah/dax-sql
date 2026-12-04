-- per StoreKey present in Target (COUNTROWS is never blank, so every group is kept); v = SUM(Target)
SELECT t.StoreKey, SUM(t.Target) AS v
FROM Target AS t
GROUP BY t.StoreKey
