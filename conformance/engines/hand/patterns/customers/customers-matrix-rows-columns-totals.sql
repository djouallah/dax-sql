-- Country rows, year columns, each with a total: buyers, and new buyers (first order ever on or after the period's first date).
WITH f AS (SELECT CustomerKey, min("Order Date") AS first FROM Sales GROUP BY ALL),
x AS (SELECT c.Country, d.Year, s.CustomerKey, f.first
      FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d.Date = s."Order Date"
      JOIN f ON f.CustomerKey = s.CustomerKey),
yl AS (SELECT Year, min(Date) AS lo FROM "Date" GROUP BY ALL),
al AS (SELECT min(Date) AS lo FROM "Date"),
r AS (
  SELECT Country, false AS rt, x.Year, false AS ct, count(DISTINCT CustomerKey) AS n,
         nullif(count(DISTINCT CustomerKey) FILTER (WHERE first >= yl.lo), 0) AS nw
  FROM x JOIN yl ON yl.Year = x.Year GROUP BY Country, x.Year
  UNION ALL
  SELECT Country, false, NULL, true, count(DISTINCT CustomerKey),
         nullif(count(DISTINCT CustomerKey) FILTER (WHERE first >= al.lo), 0) FROM x, al GROUP BY Country
  UNION ALL
  SELECT NULL, true, x.Year, false, count(DISTINCT CustomerKey),
         nullif(count(DISTINCT CustomerKey) FILTER (WHERE first >= yl.lo), 0) FROM x JOIN yl ON yl.Year = x.Year GROUP BY x.Year
  UNION ALL
  SELECT NULL, true, NULL, true, count(DISTINCT CustomerKey),
         nullif(count(DISTINCT CustomerKey) FILTER (WHERE first >= al.lo), 0) FROM x, al)
SELECT Country, Year, rt, ct, n, nw FROM r ORDER BY rt DESC, Country, ct DESC, Year
