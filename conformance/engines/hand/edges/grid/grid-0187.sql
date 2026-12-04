SELECT c.Segment, s.StoreKey, COUNT(DISTINCT s.CustomerKey) AS v
FROM Sales AS s JOIN Customer AS c ON s.CustomerKey = c.CustomerKey
GROUP BY c.Segment, s.StoreKey
