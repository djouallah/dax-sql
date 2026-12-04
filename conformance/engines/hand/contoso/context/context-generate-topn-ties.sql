-- Per color (with the blank row), the customers (with the blank row) whose sales under that color are the highest; ties all kept.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     custs AS (SELECT CustomerKey, Customer FROM Customer UNION ALL SELECT NULL, NULL),
     v AS (SELECT co.Color, cu.Customer,
             (SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey)
               WHERE p.Color IS NOT DISTINCT FROM co.Color AND s.CustomerKey IS NOT DISTINCT FROM cu.CustomerKey) AS amt
           FROM colors co, custs cu),
     r AS (SELECT *, rank() OVER (PARTITION BY Color ORDER BY amt DESC NULLS LAST) AS rk FROM v)
SELECT Color, Customer FROM r WHERE rk = 1
