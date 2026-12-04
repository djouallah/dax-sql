SELECT c.City, COUNT(*) AS v FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey GROUP BY c.City
