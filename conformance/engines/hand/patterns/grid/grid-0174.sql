SELECT c.City, SUM(s.Quantity) AS v FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey WHERE c."Birth Year" = 1954 GROUP BY c.City
