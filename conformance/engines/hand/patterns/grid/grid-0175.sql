SELECT c.City, COUNT(DISTINCT s."Order Number") AS v FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey WHERE NOT (COALESCE(s."Order Number", 0) = 271) GROUP BY c.City
