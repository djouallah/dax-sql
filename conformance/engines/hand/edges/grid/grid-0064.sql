-- Customers > 0 holds on every group with rows
SELECT "Line Number", SUM(Quantity) AS v FROM Sales GROUP BY "Line Number"
HAVING COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END) > 0
