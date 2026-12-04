SELECT c.CustomerKey, count(DISTINCT s.CustomerKey) FROM Sales s JOIN Customer c ON s.CustomerKey = c.CustomerKey WHERE s.CustomerKey = 1 GROUP BY c.CustomerKey
