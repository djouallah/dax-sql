-- Lyon customers, 2023: orders in 2023, first and last order date up to the year's end (any year), last order date in 2023.
WITH x AS (SELECT c.Customer, s."Order Number" AS o, s."Order Date" AS od
           FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.City = 'Lyon'),
r AS (
  SELECT c.Customer,
         (SELECT nullif(count(DISTINCT o), 0) FROM x WHERE x.Customer = c.Customer AND year(od) = 2023) AS orders,
         (SELECT min(od) FROM x WHERE x.Customer = c.Customer AND od <= DATE '2023-12-31')::TIMESTAMP AS f,
         (SELECT max(od) FROM x WHERE x.Customer = c.Customer AND od <= DATE '2023-12-31')::TIMESTAMP AS l,
         (SELECT max(od) FROM x WHERE x.Customer = c.Customer AND year(od) = 2023)::TIMESTAMP AS l23
  FROM (SELECT DISTINCT Customer FROM Customer WHERE City = 'Lyon') c)
SELECT * FROM r WHERE coalesce(orders::VARCHAR, f::VARCHAR, l::VARCHAR, l23::VARCHAR) IS NOT NULL ORDER BY Customer
