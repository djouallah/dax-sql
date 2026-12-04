-- The blank row of Customer (one side of Sales) holds the sales whose customer key matches no customer.
SELECT (SELECT sum(s.Amount) FROM Sales s WHERE NOT EXISTS (SELECT 1 FROM Customer c WHERE c.CustomerKey = s.CustomerKey))
