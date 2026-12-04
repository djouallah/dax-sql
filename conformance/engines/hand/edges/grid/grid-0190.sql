-- a blank segment is not 'Online' (case-insensitive comparison), so kept
SELECT c.City, SUM(s.Quantity * s."Unit Cost") AS v
FROM Sales AS s JOIN Customer AS c ON s.CustomerKey = c.CustomerKey
WHERE c.Segment IS NULL OR lower(c.Segment) <> lower('Online')
GROUP BY c.City
