SELECT c.City, sum(s.Amount)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer c ON c.CustomerKey = s.CustomerKey
WHERE p.Color = 'Red'
GROUP BY c.City
ORDER BY c.City
