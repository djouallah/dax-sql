-- 2024 by Year Month: sales, the previous month's best day's sales and its number of days with sales
-- (a filter on the marked date table's key replaces the month and year filters).
WITH m AS (SELECT "Year Month" AS ym, min(Date) AS f FROM "Date" WHERE Year = 2024 GROUP BY ALL),
ds AS (SELECT "Order Date" AS d, sum(Quantity * "Net Price") AS s FROM Sales GROUP BY ALL)
SELECT m.ym,
       (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" WHERE d."Year Month" = m.ym AND d.Year = 2024),
       (SELECT max(s) FROM ds WHERE ds.d >= date_trunc('month', m.f) - INTERVAL 1 MONTH AND ds.d < date_trunc('month', m.f)),
       (SELECT nullif(count(*), 0) FROM ds WHERE ds.d >= date_trunc('month', m.f) - INTERVAL 1 MONTH AND ds.d < date_trunc('month', m.f))
FROM m ORDER BY m.ym
