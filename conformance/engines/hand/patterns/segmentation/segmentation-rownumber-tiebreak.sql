-- Every customer and Customer's blank row with their orders, numbered by orders DESC (blank last), customer ASC: the first 15.
WITH o AS (SELECT CustomerKey, count(DISTINCT "Order Number") AS n FROM Sales GROUP BY ALL),
t AS (SELECT c.Customer, o.n FROM (SELECT Customer, CustomerKey FROM Customer UNION ALL SELECT NULL, NULL) c LEFT JOIN o ON o.CustomerKey = c.CustomerKey),
r AS (SELECT *, row_number() OVER (ORDER BY coalesce(n, 0) DESC, Customer COLLATE en_us NULLS FIRST) AS r FROM t)
SELECT Customer, n, r FROM r WHERE r <= 15 ORDER BY r
