-- per YearMonth, sales ordered on 2023-04-19; YearMonths with no such sales dropped
SELECT d.YearMonth, SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s
LEFT JOIN "Date" AS d ON s."Order Date" = d."Date"
WHERE CAST(s."Order Date" AS DATE) = DATE '2023-04-19'
GROUP BY d.YearMonth
