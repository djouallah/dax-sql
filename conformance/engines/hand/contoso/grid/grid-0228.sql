SELECT c.Customer, sum(s.Amount) FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey WHERE s.OrderDate IN (DATE '2024-06-30', DATE '2023-01-15') GROUP BY c.Customer
