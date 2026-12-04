-- Every customer and Customer's blank row: the five with most orders, every tie with the fifth kept.
WITH o AS (SELECT CustomerKey, count(DISTINCT "Order Number") AS n FROM Sales GROUP BY ALL),
t AS (SELECT c.Customer, o.n FROM (SELECT Customer, CustomerKey FROM Customer UNION ALL SELECT NULL, NULL) c LEFT JOIN o ON o.CustomerKey = c.CustomerKey),
r AS (SELECT *, rank() OVER (ORDER BY coalesce(n, 0) DESC) AS rk FROM t)
SELECT Customer, n FROM r WHERE rk <= 5
