-- Each group's Sales rows stay in effect: Year = 2024 keeps only those in 2024; the total has all rows.
WITH f AS (SELECT d.Year, s.Amount FROM Sales s LEFT JOIN "Date" d ON d.Date = s.OrderDate)
SELECT Year, sum(Amount) FILTER (WHERE Year = 2024) AS y2024
FROM f GROUP BY ROLLUP (Year)
