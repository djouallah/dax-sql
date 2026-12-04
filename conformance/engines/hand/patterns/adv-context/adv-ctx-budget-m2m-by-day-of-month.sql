-- A day of month selects every month (YearMonth) having that day; Budget sums those months.
WITH d AS (SELECT DISTINCT Day, YearMonth FROM "Date")
SELECT dd.Day, sum(b.Budget)
FROM (SELECT DISTINCT Day FROM d) dd
JOIN Budget b ON b.YearMonth IN (SELECT YearMonth FROM d WHERE d.Day = dd.Day)
GROUP BY dd.Day
HAVING sum(b.Budget) IS NOT NULL
ORDER BY dd.Day
