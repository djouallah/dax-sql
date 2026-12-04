-- per opening date not 2024-12-01 (a blank date is not equal to it)
SELECT s.Opened, SUM(t.Target) AS v
FROM Target AS t
LEFT JOIN Store AS s ON t.StoreKey = s.StoreKey
WHERE NOT COALESCE(s.Opened = DATE '2024-12-01', false)
GROUP BY s.Opened
