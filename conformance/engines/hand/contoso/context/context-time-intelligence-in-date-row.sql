-- Per day of 2024, the sales of the month before its month; summed.
SELECT sum((SELECT sum(s.Amount) FROM Sales s
             WHERE s.OrderDate >= date_trunc('month', d.Date) - INTERVAL 1 MONTH
               AND s.OrderDate < date_trunc('month', d.Date)
               AND s.OrderDate IN (SELECT Date FROM "Date")))
FROM "Date" d WHERE d.Year = 2024
