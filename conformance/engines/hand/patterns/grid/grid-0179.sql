SELECT c.City, SUM(s.Quantity) AS v FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey WHERE c.CustomerKey <> 71 GROUP BY c.City
