-- 2024 only; by gender and a grand total computed over all customers (not an average of groups).
WITH pc AS (
  SELECT c.Gender, s.CustomerKey, min(s."Order Date") AS f, max(s."Order Date") AS l,
         count(DISTINCT s."Order Date") AS n, count(DISTINCT s."Order Number") AS o
  FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d.Date = s."Order Date"
  WHERE d.Year = 2024 GROUP BY ALL),
r AS (
  SELECT Gender, false AS t, avg(CASE WHEN n > 1 THEN date_diff('day', f, l) / (n - 1) END) AS a,
         nullif(count(*) FILTER (WHERE o > 1), 0) AS rep FROM pc GROUP BY Gender
  UNION ALL
  SELECT NULL, true, avg(CASE WHEN n > 1 THEN date_diff('day', f, l) / (n - 1) END),
         nullif(count(*) FILTER (WHERE o > 1), 0) FROM pc)
SELECT * FROM r WHERE a IS NOT NULL OR rep IS NOT NULL ORDER BY t, Gender
