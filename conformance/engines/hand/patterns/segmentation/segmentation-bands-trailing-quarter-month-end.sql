-- 2024 by Year Month and band: the quarter back from the month's last date (a month end goes back to the
-- first day of the month two months earlier; first day, days), and
-- customers banded by their sales in that window.
WITH m AS (SELECT "Year Month" AS ym, max(Date) AS e FROM "Date" WHERE Year = 2024 GROUP BY ALL),
w AS (SELECT ym, e, CAST(CASE WHEN e = last_day(e) THEN date_trunc('month', e) - INTERVAL 2 MONTH
                            ELSE e - INTERVAL 3 MONTH + INTERVAL 1 DAY END AS DATE) AS st FROM m),
cs AS (SELECT w.ym, s.CustomerKey, sum(s.Quantity * s."Net Price") AS s
       FROM w JOIN Sales s ON s."Order Date" BETWEEN w.st AND w.e GROUP BY ALL)
SELECT w.ym, g.Segment,
       (SELECT min(Date) FROM "Date" d WHERE d.Date BETWEEN w.st AND w.e),
       (SELECT count(*) FROM "Date" d WHERE d.Date BETWEEN w.st AND w.e),
       (SELECT nullif(count(*), 0) FROM cs WHERE cs.ym = w.ym AND cs.s >= g."Min Sales" AND cs.s < g."Max Sales")
FROM w, Segments g ORDER BY w.ym, g.Segment
