SELECT c.Customer, count(*) FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey GROUP BY c.Customer
