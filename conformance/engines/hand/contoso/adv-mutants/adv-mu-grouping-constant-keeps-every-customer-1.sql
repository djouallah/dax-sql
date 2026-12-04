-- Customer x Color (blank rows too): the constant keeps every pair.
WITH cus AS (SELECT Customer, CustomerKey FROM Customer UNION ALL SELECT NULL, NULL),
colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL)
SELECT u.Customer, co.Color,
  (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
    WHERE p.Color IS NOT DISTINCT FROM co.Color AND s.CustomerKey IS NOT DISTINCT FROM u.CustomerKey), 1
FROM cus u, colors co ORDER BY u.Customer NULLS FIRST, co.Color NULLS FIRST
