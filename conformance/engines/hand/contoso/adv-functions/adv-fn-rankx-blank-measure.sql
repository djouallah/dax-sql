-- the blank row of Customer is in VALUES; a blank measure ranks as 0
WITH c AS (SELECT DISTINCT Customer FROM Customer UNION SELECT NULL),
s AS (SELECT c.Customer, sum(s.Amount) AS amt FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY c.Customer),
v AS (SELECT c.Customer, coalesce(s.amt, 0) AS a FROM c LEFT JOIN s ON s.Customer = c.Customer)
SELECT Customer, rank() OVER (ORDER BY a DESC), rank() OVER (ORDER BY a ASC)
FROM v ORDER BY Customer NULLS FIRST
