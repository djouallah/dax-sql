-- Each Lyon customer's 2024 order dates, the previous one and the days between.
WITH cd AS (
  SELECT DISTINCT s.CustomerKey, s."Order Date" AS od
  FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
  JOIN "Date" d ON d."Date" = s."Order Date"
  WHERE c.City = 'Lyon' AND d."Year" = 2024),
w AS (SELECT *, lag(od) OVER (PARTITION BY CustomerKey ORDER BY od) AS prev FROM cd)
SELECT CustomerKey, od, prev, CASE WHEN prev IS NOT NULL THEN date_diff('day', prev, od) END
FROM w
ORDER BY CustomerKey, od
