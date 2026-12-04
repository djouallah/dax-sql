-- Role Paris: running year totals of sales and quantity through each month.
WITH ps AS (SELECT s.Amount, s.Qty, d.Year, d.Month FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey AND c.City = 'Paris'
            JOIN "Date" d ON d.Date = s.OrderDate),
ym AS (SELECT DISTINCT Year, Month FROM "Date"),
r AS (SELECT ym.Year, ym.Month,
        (SELECT sum(Amount) FROM ps WHERE ps.Year = ym.Year AND ps.Month <= ym.Month) AS a,
        (SELECT sum(Qty) FROM ps WHERE ps.Year = ym.Year AND ps.Month <= ym.Month) AS q FROM ym)
SELECT Year, Month, a, q FROM r WHERE a IS NOT NULL OR q IS NOT NULL ORDER BY Year, Month
