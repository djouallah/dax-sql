-- The sales of quantity 1 filter Customer through their expanded table: their customers' cities,
-- and the blank row when one of them matches no customer, each with its sales.
SELECT c.City, sum(s.Amount)
FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
WHERE s.Qty = 1
GROUP BY c.City
