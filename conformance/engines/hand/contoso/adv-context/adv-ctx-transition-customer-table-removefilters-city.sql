-- Per customer row: its sales (twice: the key stays) and its city's sales.
SELECT c.*,
  (SELECT sum(Amount) FROM Sales s WHERE s.CustomerKey = c.CustomerKey),
  (SELECT sum(Amount) FROM Sales s WHERE s.CustomerKey = c.CustomerKey),
  (SELECT sum(Amount) FROM Sales s JOIN Customer c2 ON c2.CustomerKey = s.CustomerKey WHERE c2.City = c.City)
FROM Customer c ORDER BY c.CustomerKey
