-- No fct_summary column is filtered: [Generation MWh] reads the daily rows, and the 5-minute rows of
-- days after the newest whole day. [Generation share] divides by the owners' total over the kept units.
WITH cal AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'),
     du AS (SELECT DUID, Owner FROM dim_duid WHERE FuelSourceDescriptor = 'Wind'),
     c AS (SELECT DUID, output_mwh AS o, NULL::DOUBLE AS m FROM fct_summary_daily WHERE date IN (SELECT date FROM cal)
           UNION ALL
           SELECT DUID, NULL, greatest(mw, 0) FROM fct_summary
           WHERE date IN (SELECT date FROM cal) AND date > (SELECT max(date) FROM fct_summary_daily)),
     r AS (SELECT du.Owner, grouping(du.Owner) = 1 AS is_all, sum(c.o) AS o, sum(c.m) AS m
           FROM c JOIN du ON du.DUID = c.DUID GROUP BY GROUPING SETS ((du.Owner), ())),
     v AS (SELECT Owner, is_all, CASE WHEN o IS NULL AND m IS NULL THEN NULL ELSE coalesce(o, 0) + coalesce(m::DOUBLE / 12, 0) END AS mwh FROM r)
SELECT Owner, mwh, 100 * mwh / nullif((SELECT mwh FROM v WHERE is_all), 0) AS share
FROM v WHERE NOT is_all AND mwh > 0
