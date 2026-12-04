-- a blank Target is 0, below the bound
SELECT t."Date", SUM(t.Target) AS v FROM Target AS t
WHERE COALESCE(t.Target, 0) >= 538.1244
GROUP BY t."Date"
