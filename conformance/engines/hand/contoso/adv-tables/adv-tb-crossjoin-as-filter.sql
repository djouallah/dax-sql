-- Sales of Red and Blue products in 2024, by customer city; cities with none dropped.
SELECT c.City, sum(s.Amount)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d.Date = s.OrderDate
JOIN Customer c ON c.CustomerKey = s.CustomerKey
WHERE p.Color IN ('Red', 'Blue') AND d.Year = 2024
GROUP BY c.City
ORDER BY c.City
