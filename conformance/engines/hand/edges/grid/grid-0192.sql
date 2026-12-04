SELECT c.City, s."Line Number", COUNT(DISTINCT s.CustomerKey) AS v
FROM Sales AS s JOIN Customer AS c ON s.CustomerKey = c.CustomerKey
GROUP BY c.City, s."Line Number"
