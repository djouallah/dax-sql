SELECT c.Customer, s.OrderDate, sum(s.Amount) FROM Sales s LEFT JOIN Customer c ON s.CustomerKey = c.CustomerKey GROUP BY c.Customer, s.OrderDate
