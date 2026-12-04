SELECT c.Customer, sum(s.Amount) FROM Sales s LEFT JOIN Customer c ON s.CustomerKey = c.CustomerKey WHERE coalesce(s.ProductKey, 0) BETWEEN 1 AND 3 GROUP BY c.Customer
