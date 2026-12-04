SELECT hour("Clock") AS hour, COUNT(*) AS n, MAX("Clock") AS latest
FROM "Edge" GROUP BY ALL ORDER BY hour NULLS FIRST
