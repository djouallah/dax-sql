-- per Customer segment, customers 1 and below; Sales rows whose key matches no customer (or is
-- blank) belong to the blank Customer row, whose key (blank = 0) passes < 2 and whose Segment is blank
SELECT c.Segment, NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v
FROM Sales AS s
LEFT JOIN Customer AS c ON s.CustomerKey = c.CustomerKey
WHERE COALESCE(c.CustomerKey, 0) < 2
GROUP BY c.Segment
