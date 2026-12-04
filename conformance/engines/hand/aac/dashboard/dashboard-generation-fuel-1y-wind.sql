-- Neither fct_summary's columns nor dim_time is filtered: [Generation MWh] and [Charging MWh] read the
-- daily rows, and the 5-minute rows of days after the newest whole day. The subtotal per date is "all".
WITH cal AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'),
     du AS (SELECT DUID, FuelSourceDescriptor AS g FROM dim_duid WHERE FuelSourceDescriptor = 'Wind'),
     c AS (SELECT date, DUID, output_mwh AS o, charging_mwh AS ch FROM fct_summary_daily WHERE date IN (SELECT date FROM cal)
           UNION ALL
           SELECT date, DUID, greatest(mw, 0)::DOUBLE / 12, least(mw, 0)::DOUBLE / 12 FROM fct_summary
           WHERE date IN (SELECT date FROM cal) AND date > (SELECT max(date) FROM fct_summary_daily)),
     r AS (SELECT c.date, du.g, grouping(du.g) = 1 AS is_all, sum(c.o) AS o, sum(c.ch) AS ch
           FROM c JOIN du ON du.DUID = c.DUID
           GROUP BY GROUPING SETS ((c.date, du.g), (c.date))),
     s AS (SELECT *, 100 * o / nullif(max(CASE WHEN is_all THEN o END) OVER (PARTITION BY date), 0) AS share FROM r)
SELECT date, g, o, ch, share, is_all FROM s
WHERE o IS NOT NULL OR ch IS NOT NULL OR share IS NOT NULL
ORDER BY date, g NULLS FIRST, is_all
