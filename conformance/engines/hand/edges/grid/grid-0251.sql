-- per weekday, targets of exactly 523.6093
SELECT d.Weekday, SUM(t.Target) AS v
FROM Target AS t
LEFT JOIN "Date" AS d ON t."Date" = d."Date"
WHERE t.Target = 523.6093
GROUP BY d.Weekday
