-- the 2024 sales lines of store PAR-01 by order, line, product and customer: sales and margin, a total
WITH f AS (
  SELECT s."Order Number" AS o, s."Line Number" AS l, p.Product, c.Customer, s.Quantity * s."Unit Price" AS amt,
    s.Quantity * CAST(s."Unit Cost" AS DECIMAL(38, 4)) AS cost
  FROM Sales AS s
  JOIN Store AS st ON st.StoreKey = s.StoreKey AND st.StoreKey = 'PAR-01'
  JOIN "Date" AS d ON d."Date" = s."Order Date" AND d.Year = 2024
  LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  LEFT JOIN Customer AS c ON c.CustomerKey = s.CustomerKey
)
SELECT o, l, Product, Customer, grouping(o) = 1 AS t0, SUM(amt) AS amt, SUM(amt) - SUM(cost) AS margin
FROM f GROUP BY GROUPING SETS ((o, l, Product, Customer), ())
HAVING COUNT(*) > 0
ORDER BY t0 DESC, o NULLS FIRST, l NULLS FIRST, Product COLLATE en_us NULLS FIRST, Customer COLLATE en_us NULLS FIRST
