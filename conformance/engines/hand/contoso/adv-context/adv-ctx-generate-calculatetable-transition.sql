-- With the transition: the customers who bought each color (Sales filters Customer both ways);
-- plain: every color (with the blank row) times every customer (with the blank row).
WITH k AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
cu AS (SELECT Customer FROM Customer UNION ALL SELECT NULL),
t AS (
  SELECT DISTINCT p.Color, c.Customer, 'transition' AS kind
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer c ON c.CustomerKey = s.CustomerKey),
u AS (SELECT k.Color, cu.Customer, 'plain' AS kind FROM k, cu)
SELECT * FROM (SELECT * FROM t UNION ALL SELECT * FROM u)
ORDER BY kind, Color NULLS FIRST, Customer NULLS FIRST
