-- Per city of Sales' customers (unmatched keys: the blank city), its sales.
SELECT c.City, sum(s.Amount)
FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
GROUP BY c.City
