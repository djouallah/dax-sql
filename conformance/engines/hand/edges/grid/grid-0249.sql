-- per weekday; a target with no Date row goes to the blank row
SELECT d.Weekday, SUM(t.Target) AS v
FROM Target AS t
LEFT JOIN "Date" AS d ON t."Date" = d."Date"
GROUP BY d.Weekday
