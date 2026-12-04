SELECT c.City, SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s JOIN Customer AS c ON s.CustomerKey = c.CustomerKey
GROUP BY c.City
