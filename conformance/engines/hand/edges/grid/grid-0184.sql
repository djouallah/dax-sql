SELECT c.Segment, SUM(s.Quantity) AS v
FROM Sales AS s JOIN Customer AS c ON s.CustomerKey = c.CustomerKey
GROUP BY c.Segment
