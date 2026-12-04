-- per Target date (COUNTROWS keeps every group); v = SUM(Target)
SELECT t."Date", SUM(t.Target) AS v
FROM Target AS t
GROUP BY t."Date"
