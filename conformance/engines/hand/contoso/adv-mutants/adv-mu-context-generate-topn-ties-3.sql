-- Per color (blank row too), the customers (blank row too) with the most sales, ties kept, and the sales.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
cus AS (SELECT Customer, CustomerKey FROM Customer UNION ALL SELECT NULL, NULL),
g AS (SELECT co.Color, u.Customer,
        (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
          WHERE p.Color IS NOT DISTINCT FROM co.Color AND s.CustomerKey IS NOT DISTINCT FROM u.CustomerKey) AS v
      FROM colors co, cus u),
r AS (SELECT *, rank() OVER (PARTITION BY Color ORDER BY v DESC NULLS LAST) AS rk FROM g)
SELECT Color, Customer, v FROM r WHERE rk <= 1 ORDER BY Color NULLS FIRST, Customer NULLS FIRST
