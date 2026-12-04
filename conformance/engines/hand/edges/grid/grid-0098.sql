-- per Quantity: v = DISTINCTCOUNT(CustomerKey); ORDER BY v DESC (blank last), Quantity (blank first)
SELECT s.Quantity, COUNT(DISTINCT s.CustomerKey) + MAX(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END) AS v
FROM Sales AS s
GROUP BY s.Quantity
ORDER BY v DESC NULLS LAST, s.Quantity ASC NULLS FIRST
