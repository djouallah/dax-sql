-- Sales rows whose key matches no customer belong to Customer's blank row (blank Segment)
SELECT c.Segment, NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v
FROM Sales AS s LEFT JOIN Customer AS c ON s.CustomerKey = c.CustomerKey
GROUP BY c.Segment
