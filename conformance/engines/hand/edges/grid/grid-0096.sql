-- per Quantity: v = DISTINCTCOUNTNOBLANK(CustomerKey); [Lines] is never blank for a present group
SELECT s.Quantity, NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v
FROM Sales AS s
GROUP BY s.Quantity
