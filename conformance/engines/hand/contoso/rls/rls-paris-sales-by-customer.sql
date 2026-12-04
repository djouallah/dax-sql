SELECT c.Customer, sum(s.Amount) AS s
FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey AND c.City = 'Paris'
GROUP BY c.Customer
HAVING sum(s.Amount) IS NOT NULL
