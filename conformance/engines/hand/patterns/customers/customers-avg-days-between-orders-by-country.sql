-- Per country: customers with more than one order date, (last - first) / (distinct dates - 1), averaged.
WITH pc AS (
  SELECT c.Country, s.CustomerKey, min(s."Order Date") AS f, max(s."Order Date") AS l, count(DISTINCT s."Order Date") AS n
  FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY ALL)
SELECT Country,
       avg(CASE WHEN n > 1 THEN date_diff('day', f, l) / (n - 1) END),
       count(*)
FROM pc GROUP BY Country ORDER BY Country
