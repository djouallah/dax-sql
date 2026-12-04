-- 2024 by 'Date'[Year Month]: sales (order date), target (target date), sales over target; the
-- year's target with ALLSELECTED('Date') and with the month's filter removed; the count of the
-- year's months with a target; the target on the month's last day
WITH d AS (SELECT * FROM "Date" WHERE Year = 2024),
tg AS (SELECT d."Year Month", d."Date", t.Target FROM Target AS t JOIN d ON d."Date" = t."Date"),
yt AS (SELECT SUM(Target) AS v FROM tg),
mt AS (SELECT "Year Month", SUM(Target) AS v FROM tg GROUP BY ALL),
g AS (SELECT DISTINCT "Year Month" FROM d),
m AS (
  SELECT g."Year Month" AS ym,
    (SELECT SUM(s.Quantity * s."Unit Price") FROM Sales AS s JOIN d ON d."Date" = s."Order Date"
       WHERE d."Year Month" = g."Year Month") AS sales,
    (SELECT v FROM mt WHERE mt."Year Month" = g."Year Month") AS target,
    (SELECT v FROM yt) AS year_target,
    (SELECT NULLIF(COUNT(*), 0) FROM mt WHERE v IS NOT NULL) AS months,
    (SELECT SUM(Target) FROM tg WHERE tg."Date" = (SELECT max("Date") FROM d WHERE d."Year Month" = g."Year Month")) AS last_day
  FROM g
)
SELECT ym, sales, target, CASE WHEN target <> 0 THEN sales / target END, year_target, year_target, months, last_day
FROM m
WHERE sales IS NOT NULL OR target IS NOT NULL OR year_target IS NOT NULL OR months IS NOT NULL OR last_day IS NOT NULL
ORDER BY ym COLLATE en_us
