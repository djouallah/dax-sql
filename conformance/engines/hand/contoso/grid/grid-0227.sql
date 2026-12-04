SELECT c.Customer, count(*) FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey WHERE c.City IN ('Rome', 'Paris') GROUP BY c.Customer
