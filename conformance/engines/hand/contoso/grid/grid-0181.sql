SELECT c.Customer, sum(s.Amount) FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey WHERE c.City = 'Paris' GROUP BY c.Customer
