WITH c AS (SELECT Customer, CustomerKey FROM Customer UNION ALL SELECT NULL, NULL),
a AS (SELECT CustomerKey, sum(Amount) AS amt FROM Sales GROUP BY CustomerKey),
v AS (SELECT c.Customer, coalesce(floor(a.amt / 1000) * 1000, 0) AS b FROM c LEFT JOIN a ON a.CustomerKey = c.CustomerKey)
SELECT Customer, rank() OVER (ORDER BY b DESC), dense_rank() OVER (ORDER BY b DESC), rank() OVER (ORDER BY b ASC) FROM v ORDER BY Customer NULLS FIRST
