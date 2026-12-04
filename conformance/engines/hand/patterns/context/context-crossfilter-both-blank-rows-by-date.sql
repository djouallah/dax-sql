-- CROSSFILTER BOTH: the day's sales lines filter Product (and Customer): the products (customers)
-- they reach, their brands (countries).
WITH s AS (
  SELECT sa."Order Date" AS d, sa.ProductKey, p.Brand, sa.CustomerKey, cu.Country
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey JOIN Customer cu ON cu.CustomerKey = sa.CustomerKey
  WHERE sa."Order Date" IN (DATE '2023-05-17', DATE '2024-08-09', DATE '2024-11-30'))
SELECT d, count(*), count(DISTINCT ProductKey), count(DISTINCT ProductKey), count(DISTINCT ProductKey),
  string_agg(DISTINCT Brand, ', ' ORDER BY Brand),
  count(DISTINCT CustomerKey), count(DISTINCT CustomerKey), count(DISTINCT CustomerKey),
  string_agg(DISTINCT Country, ', ' ORDER BY Country)
FROM s GROUP BY d ORDER BY d
