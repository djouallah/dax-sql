-- Role RedOnly. INDEX(1, ALL(Customer[Customer]) ascending): the blank row first; per (name, category) of the red
-- products' sales, the average quantity of that customer.
WITH custs AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL),
pick AS (SELECT Customer FROM custs ORDER BY Customer ASC NULLS FIRST LIMIT 1),
rs AS (SELECT s.*, p.Name, k.Category, c.Customer FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey AND p.Color = 'Red'
       LEFT JOIN Category k ON k.CategoryKey = p.CategoryKey LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey),
g AS (SELECT DISTINCT Name, Category FROM rs)
SELECT g.Name, g.Category, (SELECT avg(Qty) FROM rs WHERE rs.Name = g.Name AND rs.Category IS NOT DISTINCT FROM g.Category
  AND rs.Customer IS NOT DISTINCT FROM (SELECT Customer FROM pick)) FROM g
