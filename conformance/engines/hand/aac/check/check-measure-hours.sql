-- [Hours]: 24 per day of fct_region_daily up to its newest day, plus distinct (date, time) of
-- fct_region after it / 12
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary)),
last AS (SELECT max(date) AS d FROM fct_region_daily),
dly AS (SELECT w.date, 24 * count(DISTINCT x.date) AS v FROM w JOIN fct_region_daily x ON x.date = w.date GROUP BY w.date),
fiv AS (SELECT w.date, count(DISTINCT r.time)::DOUBLE / 12 AS v FROM w JOIN fct_region r ON r.date = w.date
        WHERE r.date > (SELECT d FROM last) GROUP BY w.date),
h AS (SELECT w.date, CASE WHEN dly.v IS NULL AND fiv.v IS NULL THEN NULL ELSE coalesce(dly.v, 0) + coalesce(fiv.v, 0) END AS v
      FROM w LEFT JOIN dly ON dly.date = w.date LEFT JOIN fiv ON fiv.date = w.date)
SELECT date, v FROM h WHERE v IS NOT NULL ORDER BY date
