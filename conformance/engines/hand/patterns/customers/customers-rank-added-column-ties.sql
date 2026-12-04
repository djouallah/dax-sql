-- 2024 buyers' order counts, ranked dense and skip within the country.
WITH t AS (
  SELECT c.Country, c.Customer, count(DISTINCT s."Order Number") AS orders
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
  WHERE d."Year" = 2024
  GROUP BY c.Country, c.Customer)
SELECT Country, Customer, orders,
       dense_rank() OVER (PARTITION BY Country ORDER BY orders DESC) AS dr,
       rank() OVER (PARTITION BY Country ORDER BY orders DESC)
FROM t
ORDER BY Country NULLS FIRST, dr, Customer NULLS FIRST
