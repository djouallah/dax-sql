-- per Brand present in Target, a blank Brand its own group
SELECT t.Brand, SUM(t.Target) AS v
FROM Target AS t
GROUP BY t.Brand
