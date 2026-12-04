-- Role RedOnly: Sales keeps the red products' rows. Per customer (Customer is not filtered).
WITH sales AS (SELECT * FROM Sales WHERE ProductKey IN (SELECT ProductKey FROM Product WHERE Color = 'Red')),
pc AS (SELECT c.CustomerKey, c.Customer, (SELECT sum(Amount) FROM sales s WHERE s.CustomerKey = c.CustomerKey) AS amt FROM Customer c),
pn AS (SELECT c.Customer, (SELECT sum(Amount) FROM sales s JOIN Customer c2 ON c2.CustomerKey = s.CustomerKey WHERE c2.Customer = c.Customer) AS amt
       FROM (SELECT DISTINCT Customer FROM Customer) c)
SELECT (SELECT sum(amt) FROM pc), (SELECT max(amt) FROM pn), (SELECT nullif(count(amt), 0) FROM pc)
