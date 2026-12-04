SELECT NULLIF(COUNT(DISTINCT s.ProductKey), 0) AS v FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey
