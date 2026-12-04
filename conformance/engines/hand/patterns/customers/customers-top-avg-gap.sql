-- Customers with three or more order dates: average days between order dates, top ten.
WITH c AS (
  SELECT CustomerKey, count(DISTINCT "Order Date") AS n, min("Order Date") AS f, max("Order Date") AS l
  FROM Sales GROUP BY CustomerKey HAVING count(DISTINCT "Order Date") >= 3)
SELECT CustomerKey, date_diff('day', f, l) / (n - 1) AS gap
FROM c ORDER BY gap DESC, CustomerKey LIMIT 10
