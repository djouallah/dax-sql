-- Per year (2023 only) and color: the name is not in scope, so the average amount (a decimal, 4 places).
SELECT d."Year", p.Color, CAST(avg(s.Amount) AS DECIMAL(18,4))
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate
WHERE d."Year" IN (2023)
GROUP BY d."Year", p.Color
