-- per weekday, Date rows with a month (not the blank row)
SELECT d.Weekday, SUM(t.Target) AS v
FROM Target AS t
JOIN "Date" AS d ON t."Date" = d."Date"
WHERE d."Month" IS NOT NULL
GROUP BY d.Weekday
