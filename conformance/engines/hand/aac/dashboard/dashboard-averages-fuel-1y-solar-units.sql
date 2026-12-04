-- Each group's dim_duid rows filter dim_region both ways, so [Hours] counts the group's regions.
-- [Generation share]'s denominator is all the units the outer filters keep (ALLSELECTED(dim_duid)).
WITH cal AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'),
     du AS (SELECT DUID, FuelSourceDescriptor AS g, Region FROM dim_duid WHERE FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1')),
     -- daily rows, and 5-minute rows after the newest whole day
     c AS (SELECT DUID, output_mwh AS v FROM fct_summary_daily WHERE date IN (SELECT date FROM cal)
           UNION ALL
           SELECT DUID, greatest(mw, 0)::DOUBLE / 12 FROM fct_summary
           WHERE date IN (SELECT date FROM cal) AND date > (SELECT max(date) FROM fct_summary_daily)),
     gen AS (SELECT du.g, sum(c.v) AS mwh FROM c JOIN du ON du.DUID = c.DUID GROUP BY du.g),
     tot AS (SELECT sum(c.v) AS mwh FROM c JOIN du ON du.DUID = c.DUID),
     -- 24 a day of the group's regions' daily rows, and 5-minute intervals after the newest whole day
     hd AS (SELECT g.g, nullif(24 * count(DISTINCT r.date), 0) AS h
            FROM (SELECT DISTINCT g, Region FROM du) g JOIN fct_region_daily r ON r.REGIONID = g.Region
            WHERE r.date IN (SELECT date FROM cal) GROUP BY g.g),
     hm AS (SELECT g.g, count(DISTINCT (r.date, r.time)) / 12 AS h
            FROM (SELECT DISTINCT g, Region FROM du) g JOIN fct_region r ON r.REGIONID = g.Region
            WHERE r.date IN (SELECT date FROM cal) AND r.date > (SELECT max(date) FROM fct_region_daily) GROUP BY g.g),
     h AS (SELECT g, CASE WHEN sum(h) IS NULL THEN NULL ELSE sum(h) END AS hours
           FROM (SELECT * FROM hd UNION ALL SELECT * FROM hm) GROUP BY g),
     r AS (SELECT gen.g AS series, gen.mwh / nullif(h.hours, 0) AS avg, 100 * gen.mwh / nullif(tot.mwh, 0) AS share
           FROM gen LEFT JOIN h ON h.g IS NOT DISTINCT FROM gen.g, tot)
SELECT series, avg, share FROM r
WHERE avg IS NOT NULL OR share IS NOT NULL
ORDER BY avg DESC NULLS LAST, series NULLS FIRST
