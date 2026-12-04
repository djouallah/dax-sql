-- CustomerKey IN {8, 21} and Order Number <> 179 (a blank Order Number is 0, so <> 179 holds); v = DISTINCTCOUNTNOBLANK(CustomerKey)
SELECT s.Quantity, NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v
FROM Sales AS s
WHERE s.CustomerKey IN (8, 21) AND COALESCE(s."Order Number", 0) <> 179
GROUP BY s.Quantity
