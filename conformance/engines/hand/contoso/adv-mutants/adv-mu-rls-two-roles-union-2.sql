-- Roles Paris and RedOnly together: a table keeps the rows either role keeps. Sales: the rows of a
-- Paris customer or of a red product; Customer and Product: all their rows (RedOnly does not filter
-- Customer, Paris not Product). The query filters no Sales row, so both ways Sales filters neither.
WITH cust AS (SELECT * FROM Customer WHERE City = 'Paris' UNION SELECT * FROM Customer),
prod AS (SELECT * FROM Product UNION SELECT * FROM Product WHERE Color = 'Red'),
sales AS (SELECT * FROM Sales
          WHERE CustomerKey IN (SELECT CustomerKey FROM Customer WHERE City = 'Paris')
             OR ProductKey IN (SELECT ProductKey FROM Product WHERE Color = 'Red'))
SELECT (SELECT sum(Amount) FROM sales),
       (SELECT nullif(count(*), 0) FROM cust),
       (SELECT nullif(count(*), 0) FROM prod)
