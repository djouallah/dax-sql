-- 2023 sales and orders of French and German customers, by brand and color.
SELECT p.Brand, p.Color, sum(s.Quantity * s."Net Price"), count(DISTINCT s."Order Number")
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d.Date = s."Order Date"
JOIN Customer c ON c.CustomerKey = s.CustomerKey
WHERE d.Year = 2023 AND c.Country IN ('France', 'Germany')
GROUP BY ALL
ORDER BY p.Brand, p.Color
