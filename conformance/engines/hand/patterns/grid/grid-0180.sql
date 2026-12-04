SELECT c.City, SUM(s.Quantity * s."Unit Cost") AS v FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey WHERE s.Quantity IS NOT NULL GROUP BY c.City
