-- Customers whose 2024 sales exceed 15000: their 2024 sales and orders.
SELECT k.Customer, sum(s.Quantity * s."Net Price"), count(DISTINCT s."Order Number")
FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Customer k ON k.CustomerKey = s.CustomerKey
WHERE d.Year = 2024
GROUP BY k.Customer HAVING sum(s.Quantity * s."Net Price") > 15000
ORDER BY k.Customer
