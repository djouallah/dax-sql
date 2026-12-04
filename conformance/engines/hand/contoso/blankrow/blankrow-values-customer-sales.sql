-- Every customer name and the blank row of Customer (one side of Sales), each with its sales.
WITH v AS (SELECT DISTINCT Customer FROM Customer UNION SELECT NULL),
s AS (SELECT c.Customer, sum(f.Amount) AS s FROM Sales f LEFT JOIN Customer c ON c.CustomerKey = f.CustomerKey GROUP BY c.Customer)
SELECT v.Customer, s.s FROM v LEFT JOIN s ON s.Customer IS NOT DISTINCT FROM v.Customer
