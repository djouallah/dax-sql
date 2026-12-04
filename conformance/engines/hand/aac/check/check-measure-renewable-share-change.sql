-- [Renewable share change] per day: the day's share less the day before's, when both days have
-- 24 [Hours]
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary)),
lastg AS (SELECT max(date) AS d FROM fct_summary_daily),
lastr AS (SELECT max(date) AS d FROM fct_region_daily),
-- [Generation MWh] per calendar day and unit: daily output up to fct_summary_daily's newest day,
-- the 5-minute reads after it / 12
gu AS (SELECT date, DUID, sum(output_mwh) AS v FROM fct_summary_daily GROUP BY ALL
       UNION ALL
       SELECT date, DUID, sum(greatest(coalesce(mw, 0), 0))::DOUBLE / 12 FROM fct_summary
       WHERE date > (SELECT d FROM lastg) GROUP BY ALL),
-- [Renewable share] per calendar day: renewable units' MWh (blank as 0) over non-storage units'
rs AS (SELECT c.date,
         100 * coalesce(sum(gu.v) FILTER (WHERE d.Renewable = true), 0)
           / nullif(sum(gu.v) FILTER (WHERE d.Storage = false), 0) AS v
       FROM dim_calendar c JOIN gu ON gu.date = c.date JOIN dim_duid d ON d.DUID = gu.DUID GROUP BY c.date),
hd AS (SELECT date, 24 * count(DISTINCT date) AS v FROM fct_region_daily GROUP BY date
       UNION ALL
       SELECT date, count(DISTINCT time)::DOUBLE / 12 FROM fct_region WHERE date > (SELECT d FROM lastr) GROUP BY date),
h AS (SELECT date, sum(v) AS v FROM hd GROUP BY date)
SELECT w.date,
  CASE WHEN n.v IS NULL AND b.v IS NULL THEN NULL ELSE coalesce(n.v, 0) - coalesce(b.v, 0) END AS chg
FROM w JOIN h hn ON hn.date = w.date AND hn.v = 24
       JOIN h hb ON hb.date = w.date - INTERVAL 1 DAY AND hb.v = 24
       LEFT JOIN rs n ON n.date = w.date
       LEFT JOIN rs b ON b.date = w.date - INTERVAL 1 DAY
WHERE chg IS NOT NULL ORDER BY w.date
