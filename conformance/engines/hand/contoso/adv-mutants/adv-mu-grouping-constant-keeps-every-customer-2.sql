-- A BLANK() keeps no row: the customers with sales.
SELECT c.Customer, sum(s.Amount), NULL FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY c.Customer ORDER BY c.Customer
