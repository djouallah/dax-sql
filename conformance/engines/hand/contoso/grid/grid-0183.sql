SELECT c.CustomerKey, s.Amount, sum(s.Amount) FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey GROUP BY c.CustomerKey, s.Amount
