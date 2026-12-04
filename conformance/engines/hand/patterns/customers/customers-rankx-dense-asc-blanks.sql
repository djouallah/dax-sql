-- French customers' 2022 order counts ranked ascending, blank (no order) lowest.
WITH o AS (
  SELECT c.Customer,
         (SELECT count(DISTINCT s."Order Number") FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
          JOIN Customer c2 ON c2.CustomerKey = s.CustomerKey
          WHERE c2.Customer = c.Customer AND c2.Country = 'France' AND d."Year" = 2022) AS n
  FROM (SELECT DISTINCT Customer FROM Customer WHERE Country = 'France') c),
r AS (
  SELECT Customer, CASE WHEN n = 0 THEN NULL ELSE n END AS orders, n,
         dense_rank() OVER (ORDER BY n) AS dr,
         rank() OVER (ORDER BY n) AS sr
  FROM o)
SELECT Customer, orders, dr, sr FROM r ORDER BY dr, Customer
