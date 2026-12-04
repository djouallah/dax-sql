-- Each calculation item applied once to [Sales PY DateAdd] (sales on the dates of the context moved
-- back one year by DATEADD, kept to the Date table), per currency; blank cells dropped.
-- Contexts: Current = every date; PY = SAMEPERIODLASTYEAR of every date; YTD = DATESYTD of every
-- date; MAT = DATESINPERIOD(MAX date, -1 YEAR). YoY = Current - PY when both are there; YoY % = YoY / PY.
WITH b AS (SELECT max(Date) AS mx FROM "Date"),
ctx AS (
  SELECT 'Current' AS item, Date FROM "Date"
  UNION ALL SELECT 'PY', d.Date FROM "Date" d WHERE d.Date + INTERVAL 1 YEAR IN (SELECT Date FROM "Date")
  UNION ALL SELECT 'YTD', d.Date FROM "Date" d, b WHERE d.Date >= make_date(year(b.mx), 1, 1) AND d.Date <= b.mx
  UNION ALL SELECT 'MAT', d.Date FROM "Date" d, b WHERE d.Date > b.mx - INTERVAL 1 YEAR AND d.Date <= b.mx),
-- DATEADD(-1 YEAR) of each context
shifted AS (SELECT DISTINCT c.item, d.Date FROM ctx c JOIN "Date" d ON d.Date = c.Date - INTERVAL 1 YEAR),
cur AS (SELECT DISTINCT Currency, CurrencyCode FROM Currency),
v AS (SELECT sh.item, cu.Currency, sum(s.Quantity * s."Net Price") AS m
      FROM shifted sh JOIN Sales s ON s."Order Date" = sh.Date JOIN cur cu ON cu.CurrencyCode = s.CurrencyCode
      GROUP BY sh.item, cu.Currency),
c AS (SELECT Currency, m FROM v WHERE item = 'Current'),
p AS (SELECT Currency, m FROM v WHERE item = 'PY'),
yoy AS (SELECT c.Currency, c.m - p.m AS m FROM c JOIN p ON p.Currency = c.Currency),
r AS (
  SELECT item, Currency, m FROM v WHERE item IN ('Current', 'PY', 'YTD', 'MAT')
  UNION ALL SELECT 'YoY', Currency, m FROM yoy
  UNION ALL SELECT 'YoY %', yoy.Currency, yoy.m / NULLIF(p.m, 0) FROM yoy JOIN p ON p.Currency = yoy.Currency)
SELECT item, Currency, m FROM r WHERE m IS NOT NULL
