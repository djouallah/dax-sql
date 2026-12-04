-- Per color (blank row too), the cities (blank row too) with the fewest orders, blank first, ties kept.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
cities AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
g AS (SELECT co.Color, ci.City,
        (SELECT nullif(count(*), 0) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer c ON c.CustomerKey = s.CustomerKey
          WHERE p.Color IS NOT DISTINCT FROM co.Color AND c.City IS NOT DISTINCT FROM ci.City) AS n
      FROM colors co, cities ci),
r AS (SELECT *, rank() OVER (PARTITION BY Color ORDER BY n ASC NULLS FIRST) AS rk FROM g)
SELECT Color, City FROM r WHERE rk <= 1 ORDER BY Color NULLS FIRST, City NULLS FIRST
