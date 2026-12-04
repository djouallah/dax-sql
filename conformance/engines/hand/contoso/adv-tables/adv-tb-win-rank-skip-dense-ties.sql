WITH c AS (SELECT Customer, CustomerKey FROM Customer UNION ALL SELECT NULL, NULL),
a AS (SELECT CustomerKey, sum(Amount) AS amt FROM Sales GROUP BY CustomerKey),
v AS (SELECT c.Customer, floor(a.amt / 1000) * 1000 AS b FROM c LEFT JOIN a ON a.CustomerKey = c.CustomerKey)
SELECT Customer, b, rank() OVER (ORDER BY b DESC NULLS LAST), dense_rank() OVER (ORDER BY b DESC NULLS LAST) FROM v ORDER BY Customer NULLS FIRST
