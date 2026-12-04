-- Per customer and city: the largest sale of products at price 60.
SELECT c.Customer, c.City, max(s.Amount) AS m0
FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey
WHERE p.Price = 60
GROUP BY c.Customer, c.City
