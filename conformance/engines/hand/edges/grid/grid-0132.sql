-- BLANK arithmetic: blank * 2 = blank, blank + 1 = 1, COALESCE(blank, 0) = 0
SELECT t."Date",
       SUM(t.Target) * 2 AS a,
       COALESCE(SUM(t.Target), 0) + 1 AS b,
       COALESCE(SUM(t.Target), 0) AS c
FROM Target AS t
GROUP BY t."Date"
