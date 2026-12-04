-- per Quantity: v = DISTINCTCOUNT(CustomerKey) (blank counts); kept when DISTINCTCOUNTNOBLANK > 0
SELECT s.Quantity, COUNT(DISTINCT s.CustomerKey) + MAX(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END) AS v
FROM Sales AS s
GROUP BY s.Quantity
HAVING COUNT(DISTINCT s.CustomerKey) > 0
