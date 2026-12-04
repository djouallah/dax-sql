-- per Quantity: v = DISTINCTCOUNTNOBLANK(CustomerKey) (group kept by COUNTROWS even when v is blank)
SELECT s.Quantity, NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v
FROM Sales AS s
GROUP BY s.Quantity
