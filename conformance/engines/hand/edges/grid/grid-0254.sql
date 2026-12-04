-- per store with CountryKey >= 1
SELECT s.StoreKey, SUM(t.Target) AS v
FROM Target AS t
JOIN Store AS s ON t.StoreKey = s.StoreKey
WHERE COALESCE(s.CountryKey, 0) >= 1
GROUP BY s.StoreKey
