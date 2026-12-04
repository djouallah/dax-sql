-- March 2024: sales in the month before the first visible day's.
WITH l AS (SELECT min(CAST("Date" AS DATE)) AS lo FROM "Date" WHERE Year = 2024 AND Month = 3)
SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate, l
WHERE date_trunc('month', d."Date") = date_trunc('month', l.lo) - INTERVAL 1 MONTH
