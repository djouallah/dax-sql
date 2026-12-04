-- 2023 by quarter and country: buyers whose first order ever is before the quarter, and buyers.
WITH q AS (SELECT Quarter AS q, min("Date") AS mind FROM "Date" WHERE "Year" = 2023 GROUP BY ALL),
f AS (SELECT CustomerKey, min("Order Date") AS firstever FROM Sales GROUP BY ALL),
b AS (
  SELECT DISTINCT d.Quarter AS q, c.Country, s.CustomerKey
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" JOIN Customer c ON c.CustomerKey = s.CustomerKey
  WHERE d."Year" = 2023)
SELECT b.q, b.Country, nullif(count(*) FILTER (WHERE f.firstever < q.mind), 0), count(*)
FROM b JOIN q ON q.q = b.q JOIN f ON f.CustomerKey = b.CustomerKey
GROUP BY ALL
ORDER BY b.q, b.Country
