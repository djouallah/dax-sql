-- Months of 2024 by calculation item (Current, YTD, MAT): new buyers over the item's dates, new meaning first order ever on or after the first of those dates.
WITH f AS (SELECT CustomerKey, min("Order Date") AS first FROM Sales GROUP BY ALL),
m AS (SELECT Month, min(Date) AS lo, max(Date) AS hi FROM "Date" WHERE Year = 2024 GROUP BY ALL),
p AS (
  SELECT Month, 'Current' AS item, lo, hi FROM m
  UNION ALL SELECT Month, 'YTD', DATE '2024-01-01', hi FROM m
  UNION ALL SELECT Month, 'MAT', (hi - INTERVAL 1 YEAR)::DATE + 1, hi FROM m),
pd AS (SELECT p.Month, p.item, min(d.Date) AS lo, max(d.Date) AS hi FROM p JOIN "Date" d ON d.Date BETWEEN p.lo AND p.hi GROUP BY ALL),
r AS (
  SELECT pd.Month, pd.item,
         (SELECT nullif(count(DISTINCT s.CustomerKey), 0) FROM Sales s JOIN f ON f.CustomerKey = s.CustomerKey
           WHERE s."Order Date" BETWEEN pd.lo AND pd.hi AND f.first >= pd.lo) AS nw
  FROM pd)
SELECT * FROM r WHERE nw IS NOT NULL ORDER BY Month, item
