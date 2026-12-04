-- per YearMonth from 2024 with sales; DISTINCTCOUNT counts a blank CustomerKey as a value
SELECT d.YearMonth, COUNT(DISTINCT COALESCE(CAST(s.CustomerKey AS VARCHAR), '<blank>')) AS v
FROM Sales AS s
JOIN "Date" AS d ON s."Order Date" = d."Date"
WHERE d."Year" >= 2024
GROUP BY d.YearMonth
