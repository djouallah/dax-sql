-- per store in countries 2 and 4
SELECT s.StoreKey, SUM(t.Target) AS v
FROM Target AS t
JOIN Store AS s ON t.StoreKey = s.StoreKey
WHERE s.CountryKey IN (2, 4)
GROUP BY s.StoreKey
