-- per store opening date; an unmatched store key goes to the blank row (blank Opened)
SELECT s.Opened, SUM(t.Target) AS v
FROM Target AS t
LEFT JOIN Store AS s ON t.StoreKey = s.StoreKey
GROUP BY s.Opened
