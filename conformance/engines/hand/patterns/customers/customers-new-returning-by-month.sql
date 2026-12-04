-- Months of 2024: buyers, new (first order ever in the month or later) and returning ones.
WITH f AS (SELECT CustomerKey, min("Order Date") AS first FROM Sales GROUP BY ALL),
m AS (SELECT "Year Month" AS ym, min(Date) AS lo FROM "Date" WHERE Year = 2024 GROUP BY ALL),
x AS (SELECT d."Year Month" AS ym, s.CustomerKey, f.first FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
      JOIN f ON f.CustomerKey = s.CustomerKey WHERE d.Year = 2024)
SELECT x.ym, count(DISTINCT CustomerKey),
       nullif(count(DISTINCT CustomerKey) FILTER (WHERE first >= m.lo), 0),
       nullif(count(DISTINCT CustomerKey) FILTER (WHERE first < m.lo), 0)
FROM x JOIN m ON m.ym = x.ym GROUP BY x.ym ORDER BY x.ym
