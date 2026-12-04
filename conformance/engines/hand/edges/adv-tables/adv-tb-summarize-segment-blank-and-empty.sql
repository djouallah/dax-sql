-- sales by segment (unknown customers with the blank one): quantity, distinct customer keys (blank counts)
SELECT c.Segment, SUM(s.Quantity), COUNT(DISTINCT s.CustomerKey) + MAX(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END)
FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
GROUP BY c.Segment
ORDER BY c.Segment COLLATE en_us NULLS FIRST
