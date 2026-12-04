SELECT c.City, SUM(s.Quantity * s."Unit Cost") AS v FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey GROUP BY c.City
