-- Per color of Sales: its Paris sales, its sales, the customers of its sales.
WITH f AS (SELECT s.Amount, s.CustomerKey, p.Color, c.City FROM Sales s
           LEFT JOIN Product p ON p.ProductKey = s.ProductKey
           LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey)
SELECT Color, sum(Amount) FILTER (WHERE City = 'Paris'), sum(Amount),
       (SELECT count(*) FROM Customer cu WHERE cu.CustomerKey IN (SELECT CustomerKey FROM f f2 WHERE f2.Color IS NOT DISTINCT FROM f.Color))
FROM f GROUP BY Color ORDER BY Color NULLS FIRST
