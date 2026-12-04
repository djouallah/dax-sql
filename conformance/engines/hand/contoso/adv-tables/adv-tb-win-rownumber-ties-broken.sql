WITH c AS (SELECT Customer, CustomerKey FROM Customer UNION ALL SELECT NULL, NULL),
a AS (SELECT CustomerKey, sum(Amount) AS amt FROM Sales GROUP BY CustomerKey),
v AS (SELECT c.Customer, floor(a.amt / 1000) * 1000 AS b FROM c LEFT JOIN a ON a.CustomerKey = c.CustomerKey),
k AS (SELECT Customer, row_number() OVER (ORDER BY b DESC NULLS LAST, Customer NULLS FIRST) AS rn FROM v)
SELECT Customer, rn FROM k ORDER BY rn
