SELECT t.Brand, SUM(t.Target) AS v FROM Target AS t
WHERE COALESCE(t.Target, 0) >= 2230.7758
GROUP BY t.Brand
