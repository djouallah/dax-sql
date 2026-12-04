-- Each Lyon customer's 2024 order dates and the latest earlier one.
WITH cd AS (
  SELECT DISTINCT s.CustomerKey, s."Order Date" AS od
  FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
  JOIN "Date" d ON d."Date" = s."Order Date"
  WHERE c.City = 'Lyon' AND d."Year" = 2024)
SELECT a.CustomerKey, a.od,
       (SELECT max(b.od) FROM cd b WHERE b.CustomerKey = a.CustomerKey AND b.od < a.od)
FROM cd a
ORDER BY a.CustomerKey, a.od
