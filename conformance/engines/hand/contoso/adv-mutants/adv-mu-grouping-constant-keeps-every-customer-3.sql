-- IGNORE(1): the rows of the sales only, the constant on each.
SELECT c.Customer, sum(s.Amount), 1 FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY c.Customer ORDER BY c.Customer
