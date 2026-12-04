-- per YearMonth (order date) and CustomerKey with sales
SELECT d.YearMonth, s.CustomerKey, SUM(s.Quantity * s."Unit Cost") AS v
FROM Sales AS s
LEFT JOIN "Date" AS d ON s."Order Date" = d."Date"
GROUP BY d.YearMonth, s.CustomerKey
