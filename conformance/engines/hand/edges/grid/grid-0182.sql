SELECT c.Segment, s.ProductKey, SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s LEFT JOIN Customer AS c ON s.CustomerKey = c.CustomerKey
GROUP BY c.Segment, s.ProductKey
