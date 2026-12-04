-- Every customer and Customer's blank row: orders (distinct order numbers), ranked DESC among all
-- of them (blank as 0), SKIP and DENSE.
WITH o AS (SELECT CustomerKey, count(DISTINCT "Order Number") AS n FROM Sales GROUP BY ALL),
t AS (SELECT c.Customer, o.n, coalesce(o.n, 0) AS v FROM (SELECT Customer, CustomerKey FROM Customer UNION ALL SELECT NULL, NULL) c LEFT JOIN o ON o.CustomerKey = c.CustomerKey)
SELECT Customer, n, rank() OVER (ORDER BY v DESC), dense_rank() OVER (ORDER BY v DESC) FROM t
