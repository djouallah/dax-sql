-- sales by the customer's segment (unknown customers in the blank one); COUNTX counts non-blank
SELECT c.Segment, SUM(s.Quantity), NULLIF(COUNT(s.Quantity), 0)
FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
GROUP BY c.Segment
ORDER BY c.Segment COLLATE en_us NULLS FIRST
