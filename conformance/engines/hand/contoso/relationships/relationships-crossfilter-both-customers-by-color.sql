-- Per color (Product's blank row included): the customers with a sale of that color (two-way), and all customers.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     c AS (SELECT p.Color, count(DISTINCT cu.CustomerKey) AS n
           FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
           GROUP BY p.Color)
SELECT k.Color, c.n, (SELECT count(*) FROM Customer)
FROM colors k LEFT JOIN c ON c.Color IS NOT DISTINCT FROM k.Color
