-- distinct customer keys of the sales by segment; DISTINCTCOUNT counts a blank key as a value; a
-- key matching no customer goes to the blank row, one blank with the customer of no segment
SELECT c.Segment, count(DISTINCT s.CustomerKey) + max(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END)
FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
GROUP BY c.Segment
