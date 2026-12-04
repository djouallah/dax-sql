SELECT c.Customer, s.ShipDate, sum(s.Amount) FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey GROUP BY c.Customer, s.ShipDate
