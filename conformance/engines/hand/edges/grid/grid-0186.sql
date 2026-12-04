SELECT c.Segment, COUNT(DISTINCT s.CustomerKey) AS v
FROM Sales AS s JOIN Customer AS c ON s.CustomerKey = c.CustomerKey
WHERE NOT (s."Order Date" IS NOT DISTINCT FROM DATE '2023-11-18')
GROUP BY c.Segment
