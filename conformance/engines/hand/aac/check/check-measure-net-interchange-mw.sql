-- [Net interchange MW]: daily averages weighted 288 up to fct_region_daily's newest day, the
-- 5-minute reads after it
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary)),
last AS (SELECT max(date) AS d FROM fct_region_daily),
dly AS (SELECT w.date, 288 * sum(x.net_interchange) AS s, 288 * count(x.net_interchange) AS n
        FROM w JOIN fct_region_daily x ON x.date = w.date GROUP BY w.date),
fiv AS (SELECT w.date, sum(r.net_interchange) AS s, count(r.net_interchange) AS n
        FROM w JOIN fct_region r ON r.date = w.date WHERE r.date > (SELECT d FROM last) GROUP BY w.date),
t AS (SELECT w.date,
        CASE WHEN dly.s IS NULL AND fiv.s IS NULL THEN NULL ELSE coalesce(dly.s, 0) + coalesce(fiv.s, 0) END AS s,
        nullif(coalesce(dly.n, 0) + coalesce(fiv.n, 0), 0) AS n
      FROM w LEFT JOIN dly ON dly.date = w.date LEFT JOIN fiv ON fiv.date = w.date)
-- currency / integer is currency: 4 decimals
SELECT date, round(s::DOUBLE / n, 4) FROM t WHERE s IS NOT NULL AND n IS NOT NULL ORDER BY date
