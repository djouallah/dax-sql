-- weekday by target store key
SELECT d.Weekday, t.StoreKey, SUM(t.Target) AS v
FROM Target AS t
LEFT JOIN "Date" AS d ON t."Date" = d."Date"
GROUP BY d.Weekday, t.StoreKey
