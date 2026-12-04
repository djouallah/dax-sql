-- RANKX over ALL(Date[Year]) (blank row too); the measures turn the Title row into a filter, MAX(Net
-- Price) is no measure and sees no filter. Per year: customers of the title with sales that year
-- (bidirectional) + (budget allocated by day > 1000 or a closing balance: the closing balance, on
-- the last day of the last month; else MAX(Net Price)). The title's own value: every date.
-- Rank (DESC, SKIP) = 1 + years with a greater value. TOPN 2 by rank DESC, then Title ASC.
WITH sd AS (SELECT e.Title, d.Year, s.CustomerKey FROM Sales s JOIN Employee e ON e.EmployeeKey = s.EmployeeKey
            JOIN "Date" d ON d.Date = s."Order Date"),
years AS (SELECT DISTINCT Year FROM "Date"),
yinfo AS (SELECT y.Year,
   (SELECT sum(bb.Budget * ds.n / dm.n) FROM (SELECT YearMonth, count(*) AS n FROM "Date" WHERE Year = y.Year GROUP BY 1) ds
      JOIN (SELECT YearMonth, count(*) AS n FROM "Date" GROUP BY 1) dm ON dm.YearMonth = ds.YearMonth
      JOIN Budget bb ON bb.YearMonth = ds.YearMonth) AS alloc,
   (SELECT sum(i."On Hand") FROM Inventory i WHERE i.Date = (SELECT last_day(max(Date)) FROM "Date" WHERE Year = y.Year)
      AND i.Date IN (SELECT Date FROM "Date")) AS closing
   FROM years y
   UNION ALL SELECT NULL, NULL, NULL),
ainfo AS (SELECT (SELECT sum(Budget) FROM Budget) AS alloc,
   (SELECT sum(i."On Hand") FROM Inventory i WHERE i.Date = (SELECT last_day(max(Date)) FROM "Date")) AS closing),
mp AS (SELECT max("Net Price") AS m FROM Sales),
titles AS (SELECT DISTINCT Title FROM Employee UNION ALL SELECT NULL),
vals AS (SELECT t.Title, y.Year,
   coalesce((SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM sd WHERE sd.Title = t.Title AND sd.Year = y.Year), 0)
   + coalesce(CASE WHEN y.alloc > 1000 OR y.closing IS NOT NULL THEN y.closing ELSE mp.m END, 0) AS v
   FROM titles t CROSS JOIN yinfo y, mp),
curv AS (SELECT t.Title,
   coalesce((SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM sd WHERE sd.Title = t.Title), 0)
   + coalesce(CASE WHEN a.alloc > 1000 OR a.closing IS NOT NULL THEN a.closing ELSE mp.m END, 0) AS v
   FROM titles t, ainfo a, mp),
rk AS (SELECT c.Title, 1 + (SELECT count(*) FROM vals WHERE vals.Title IS NOT DISTINCT FROM c.Title AND vals.v > c.v) AS m0 FROM curv c)
SELECT Title, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 DESC, Title ASC NULLS FIRST) AS r FROM rk) WHERE r <= 2
