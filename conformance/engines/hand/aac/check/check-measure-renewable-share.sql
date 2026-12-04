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
       FROM dim_calendar c JOIN gu ON gu.date = c.date JOIN dim_duid d ON d.DUID = gu.DUID GROUP BY c.date)
SELECT w.date, rs.v FROM w JOIN rs ON rs.date = w.date WHERE rs.v IS NOT NULL ORDER BY w.date
