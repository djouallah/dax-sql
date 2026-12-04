-- Per calculation item, applied once to each measure reference ([Sales By Delivery Date] and
-- [Customers New Sales]); MAX(Net Price) for the titles is no measure and is left alone.
-- Contexts: Current = every date; PY = SAMEPERIODLASTYEAR of every date; YTD = DATESYTD of every
-- date; MAT = DATESINPERIOD(MAX date, -1 YEAR). YoY = Current - PY when both are there; YoY % = YoY / PY.
-- Customers New Sales in a context: the sales there of its customers whose first order (ever) is on
-- or after the context's first date.
WITH b AS (SELECT max(Date) AS mx FROM "Date"),
ctx AS (
  SELECT 'Current' AS item, Date FROM "Date"
  UNION ALL SELECT 'PY', d.Date FROM "Date" d WHERE d.Date + INTERVAL 1 YEAR IN (SELECT Date FROM "Date")
  UNION ALL SELECT 'YTD', d.Date FROM "Date" d, b WHERE d.Date >= make_date(year(b.mx), 1, 1) AND d.Date <= b.mx
  UNION ALL SELECT 'MAT', d.Date FROM "Date" d, b WHERE d.Date > b.mx - INTERVAL 1 YEAR AND d.Date <= b.mx),
items AS (SELECT DISTINCT item FROM ctx),
first AS (SELECT CustomerKey, min("Order Date") AS f FROM Sales WHERE "Order Date" IN (SELECT Date FROM "Date") GROUP BY 1),
deliv AS (SELECT i.item, (SELECT sum(s.Quantity * s."Net Price") FROM Sales s WHERE s."Delivery Date" IN (SELECT Date FROM ctx WHERE ctx.item = i.item)) AS m FROM items i),
mind AS (SELECT item, min(Date) AS lo FROM ctx GROUP BY item),
newc AS (SELECT i.item, (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN first f ON f.CustomerKey = s.CustomerKey
                         WHERE s."Order Date" IN (SELECT Date FROM ctx WHERE ctx.item = i.item) AND f.f >= i.lo) AS m FROM mind i),
tr AS (  -- each measure under each item, YoY and YoY % included
  SELECT 'deliv' AS meas, item, m FROM deliv UNION ALL SELECT 'newc', item, m FROM newc),
yoy AS (SELECT c.meas, CASE WHEN c.m IS NOT NULL AND p.m IS NOT NULL THEN c.m - p.m END AS m
        FROM tr c JOIN tr p ON p.meas = c.meas AND p.item = 'PY' WHERE c.item = 'Current'),
allv AS (SELECT * FROM tr
  UNION ALL SELECT meas, 'YoY', m FROM yoy
  UNION ALL SELECT y.meas, 'YoY %', y.m / NULLIF(p.m, 0) FROM yoy y JOIN tr p ON p.meas = y.meas AND p.item = 'PY'),
mp AS (SELECT max(s."Net Price") AS m FROM Sales s JOIN Employee e ON e.EmployeeKey = s.EmployeeKey WHERE e.Title IN ('Rep', 'VP Sales', 'CEO')),
res AS (SELECT d.item, CASE WHEN d.m IS NULL THEN 0 ELSE coalesce(n.m, 0) END * 2 + coalesce(mp.m, 0) AS m0,
               d.m IS NULL AND mp.m IS NULL AS blank
        FROM allv d JOIN allv n ON n.item = d.item AND n.meas = 'newc', mp WHERE d.meas = 'deliv')
SELECT item, m0 FROM res WHERE NOT blank
