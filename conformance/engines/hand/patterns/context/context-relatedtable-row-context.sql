-- 2023 by country: customers with a sale, and sales lines.
WITH s AS (
  SELECT c.Country, s.CustomerKey FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
  JOIN "Date" d ON d."Date" = s."Order Date" WHERE d.Year = 2023)
SELECT Country, count(DISTINCT CustomerKey), count(*) FROM s GROUP BY Country
