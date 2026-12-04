WITH f AS (SELECT s.Amount, c.City, c.Customer, c.CustomerKey FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey),
city AS (SELECT City, sum(Amount) AS a FROM f GROUP BY City),
cust AS (SELECT CustomerKey, sum(Amount) AS a FROM f GROUP BY CustomerKey),
name AS (SELECT Customer, sum(Amount) AS a FROM f GROUP BY Customer)
SELECT (SELECT max(a) FROM city), (SELECT max(a) FROM cust), (SELECT max(a) FROM name), (SELECT min(a) FROM city)
