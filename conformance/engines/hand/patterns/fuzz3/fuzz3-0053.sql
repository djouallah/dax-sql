-- 'Time Intelligence' items applied to [Customers Repeat] (customers with more than one order),
-- by gender, City <> "Lyon", no filter on Date: Current = all dates; PY = SAMEPERIODLASTYEAR of
-- all dates; YoY = Current - PY when both are there; YoY % = DIVIDE(YoY, PY); YTD = the last
-- date's year up to it; MAT = DATESINPERIOD(last date, -1, YEAR). Blank results are dropped.
WITH cal AS (SELECT min("Date") AS lo, max("Date") AS hi FROM "Date"),
     rng AS (
       SELECT 'Current' AS item, lo, hi FROM cal
       UNION ALL SELECT 'PY', (lo - INTERVAL 1 YEAR)::DATE, (hi - INTERVAL 1 YEAR)::DATE FROM cal
       UNION ALL SELECT 'YTD', date_trunc('year', hi)::DATE, hi FROM cal
       UNION ALL SELECT 'MAT', (hi - INTERVAL 1 YEAR + INTERVAL 1 DAY)::DATE, hi FROM cal),
     g AS (SELECT DISTINCT Gender FROM Customer),
     rep AS (
       SELECT r.item, g.Gender,
         (SELECT nullif(count(*), 0) FROM (
            SELECT s.CustomerKey FROM Sales s JOIN Customer c USING (CustomerKey)
            WHERE c.Gender = g.Gender AND c.City IS DISTINCT FROM 'Lyon' AND s."Order Date" BETWEEN r.lo AND r.hi
            GROUP BY ALL HAVING count(DISTINCT s."Order Number") > 1)) AS v
       FROM rng r, g),
     cur AS (SELECT Gender, v FROM rep WHERE item = 'Current'),
     py AS (SELECT Gender, v FROM rep WHERE item = 'PY'),
     yoy AS (SELECT cur.Gender, CASE WHEN cur.v IS NOT NULL AND py.v IS NOT NULL THEN cur.v - py.v END AS v
             FROM cur JOIN py USING (Gender)),
     allv AS (
       SELECT item, Gender, v::DOUBLE AS v FROM rep
       UNION ALL SELECT 'YoY', Gender, v FROM yoy
       UNION ALL SELECT 'YoY %', yoy.Gender, CASE WHEN py.v IS NULL OR py.v = 0 THEN NULL ELSE yoy.v / py.v END
                 FROM yoy JOIN py USING (Gender))
SELECT item, Gender, v FROM allv WHERE v IS NOT NULL
