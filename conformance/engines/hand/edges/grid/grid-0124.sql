-- Brand blank or not blank: every row
SELECT t."Date", SUM(t.Target) AS v
FROM Target AS t
GROUP BY t."Date"
