-- Per year and quarter: inventory summed over the quarter; on the quarter's last date (closing month,
-- last date); on the day before the quarter starts (OPENINGBALANCEQUARTER); and on the quarter's
-- last date holding inventory rows (Stock On Hand, LASTNONBLANK). All-blank rows dropped.
WITH q AS (SELECT "Year" AS y, "Quarter" AS q, MIN("Date") AS qstart, MAX("Date") AS qend FROM "Date" GROUP BY 1, 2),
inv AS (SELECT d."Year" AS y, d."Quarter" AS q, d."Date" AS dt, i."On Hand" AS oh
        FROM Inventory i JOIN "Date" d ON d."Date" = i."Date"),
g AS (SELECT q.y, q.q,
             (SELECT SUM(oh) FROM inv WHERE inv.y = q.y AND inv.q = q.q) AS summed,
             (SELECT SUM(oh) FROM inv WHERE inv.dt = last_day(q.qend)) AS closing,
             (SELECT SUM(oh) FROM inv WHERE inv.dt = q.qend) AS lastd,
             (SELECT SUM(oh) FROM inv WHERE inv.dt = q.qstart - INTERVAL 1 DAY) AS opening,
             (SELECT SUM(oh) FROM inv WHERE inv.dt = (SELECT MAX(dt) FROM inv i2 WHERE i2.y = q.y AND i2.q = q.q)) AS stock
      FROM q)
SELECT y, q, summed, closing, lastd, opening, stock FROM g
WHERE summed IS NOT NULL OR closing IS NOT NULL OR lastd IS NOT NULL OR opening IS NOT NULL OR stock IS NOT NULL
ORDER BY y, q
