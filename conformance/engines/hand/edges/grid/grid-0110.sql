-- NOT ISBLANK(Target) || NOT (Target = 594.9759), a blank Target being 0
SELECT t.StoreKey, SUM(t.Target) AS v
FROM Target AS t
WHERE t.Target IS NOT NULL OR NOT (COALESCE(t.Target, 0) = 594.9759)
GROUP BY t.StoreKey
