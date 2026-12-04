-- Months 1, 3 and 6 by year: sales, and the sales of the selected month before (by year, month).
WITH k AS (SELECT DISTINCT Year, Month FROM "Date" WHERE Month IN (1, 3, 6)),
m AS (SELECT k.Year, k.Month, (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
        WHERE d.Year = k.Year AND d.Month = k.Month) AS s FROM k),
g AS (SELECT Year, Month, s, lag(s) OVER (ORDER BY Year, Month) AS prev FROM m)
SELECT * FROM g WHERE s IS NOT NULL OR prev IS NOT NULL ORDER BY Year, Month
