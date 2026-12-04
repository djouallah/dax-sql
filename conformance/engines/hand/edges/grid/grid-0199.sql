-- unmatched store keys under Store's blank row (blank Square Meters, apart from 0)
SELECT t."Square Meters", SUM(s.Quantity) AS v
FROM Sales AS s LEFT JOIN Store AS t ON s.StoreKey = t.StoreKey
GROUP BY t."Square Meters"
