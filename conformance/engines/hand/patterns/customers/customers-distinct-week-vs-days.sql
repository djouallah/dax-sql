-- December 2024: distinct buyers per ISO week and in total, against the sum of daily distinct buyers.
WITH x AS (SELECT d."ISO Week" AS w, d.Date, s.CustomerKey FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" WHERE d."Year Month" = '2024-12'),
dd AS (SELECT w, Date, count(DISTINCT CustomerKey) AS n FROM x GROUP BY ALL),
r AS (
  SELECT w, false AS t, count(DISTINCT CustomerKey) AS n, (SELECT sum(n) FROM dd WHERE dd.w = x.w) AS sd FROM x GROUP BY w
  UNION ALL
  SELECT NULL, true, count(DISTINCT CustomerKey), (SELECT sum(n) FROM dd) FROM x HAVING count(*) > 0)
SELECT * FROM r ORDER BY t, w
