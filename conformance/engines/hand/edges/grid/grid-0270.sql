-- Target Amount over the Target rows whose (Date, StoreKey, Brand, Target) tuple is
-- one of Target's own (GENERATEALL keeps every Target row, matched or not)
SELECT SUM(t.Target) AS v
FROM Target AS t
WHERE NOT (t.Date IS NULL AND t.StoreKey IS NULL AND t.Brand IS NULL AND t.Target IS NULL)
