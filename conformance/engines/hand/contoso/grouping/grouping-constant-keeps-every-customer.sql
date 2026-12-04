-- Every customer and Customer's blank row (one side of sales_customer); s from Sales, blank row
-- holding the sales whose key matches no customer.
WITH f AS (SELECT c.Customer, s.Amount FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey),
cu AS (SELECT DISTINCT Customer FROM Customer UNION SELECT NULL)
SELECT cu.Customer, (SELECT sum(Amount) FROM f WHERE f.Customer IS NOT DISTINCT FROM cu.Customer) AS s, 1 AS one
FROM cu
