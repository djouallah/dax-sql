-- 2023: quarter and country rows with subtotals; new (first order ever on or after the period's first date) and returning buyers.
WITH f AS (SELECT CustomerKey, min("Order Date") AS first FROM Sales GROUP BY ALL),
x AS (SELECT d.Quarter, c.Country, s.CustomerKey, f.first
      FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d.Date = s."Order Date"
      JOIN f ON f.CustomerKey = s.CustomerKey WHERE d.Year = 2023),
ql AS (SELECT Quarter, min(Date) AS lo FROM "Date" WHERE Year = 2023 GROUP BY ALL),
al AS (SELECT min(Date) AS lo FROM "Date" WHERE Year = 2023),
r AS (
  SELECT x.Quarter, Country, false AS gt, false AS dt,
         nullif(count(DISTINCT CustomerKey) FILTER (WHERE first >= ql.lo), 0) AS nw,
         nullif(count(DISTINCT CustomerKey) FILTER (WHERE first < ql.lo), 0) AS rt
  FROM x JOIN ql ON ql.Quarter = x.Quarter GROUP BY x.Quarter, Country
  UNION ALL
  SELECT x.Quarter, NULL, false, true,
         nullif(count(DISTINCT CustomerKey) FILTER (WHERE first >= ql.lo), 0),
         nullif(count(DISTINCT CustomerKey) FILTER (WHERE first < ql.lo), 0)
  FROM x JOIN ql ON ql.Quarter = x.Quarter GROUP BY x.Quarter
  UNION ALL
  SELECT NULL, NULL, true, true,
         nullif(count(DISTINCT CustomerKey) FILTER (WHERE first >= al.lo), 0),
         nullif(count(DISTINCT CustomerKey) FILTER (WHERE first < al.lo), 0) FROM x, al)
SELECT * FROM r WHERE nw IS NOT NULL OR rt IS NOT NULL ORDER BY gt DESC, Quarter, dt DESC, Country
