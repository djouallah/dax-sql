-- Roles Paris and RedOnly together: a table keeps the rows either role keeps. Customer: Paris's
-- or all of them (RedOnly does not filter it); Product: all or the red ones; Sales: the rows of a
-- Paris customer or of a red product. By color (with Product's blank row).
WITH cust AS (SELECT * FROM Customer WHERE City = 'Paris' UNION SELECT * FROM Customer),
prod AS (SELECT * FROM Product UNION SELECT * FROM Product WHERE Color = 'Red'),
sales AS (SELECT * FROM Sales
          WHERE CustomerKey IN (SELECT CustomerKey FROM Customer WHERE City = 'Paris')
             OR ProductKey IN (SELECT ProductKey FROM Product WHERE Color = 'Red')),
k AS (SELECT DISTINCT Color FROM prod UNION SELECT NULL),
g AS (SELECT k.Color,
        (SELECT sum(s.Amount) FROM sales s JOIN prod p ON p.ProductKey = s.ProductKey WHERE p.Color IS NOT DISTINCT FROM k.Color) AS s,
        (SELECT nullif(count(*), 0) FROM cust) AS cust,
        (SELECT nullif(count(*), 0) FROM prod p WHERE p.Color IS NOT DISTINCT FROM k.Color) AS prod
      FROM k)
SELECT * FROM g WHERE s IS NOT NULL OR cust IS NOT NULL OR prod IS NOT NULL
ORDER BY Color NULLS FIRST
