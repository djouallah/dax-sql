-- Nothing of fct_summary or fct_region is filtered: daily rows, and 5-minute rows after the newest whole day.
-- dim_duid and dim_region filter each other: [Hours] counts the regions of the kept units.
WITH cal AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'),
     du AS (SELECT DUID, Region FROM dim_duid WHERE FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1')),
     c AS (SELECT DUID, output_mwh AS v FROM fct_summary_daily WHERE date IN (SELECT date FROM cal)
           UNION ALL
           SELECT DUID, greatest(mw, 0)::DOUBLE / 12 FROM fct_summary
           WHERE date IN (SELECT date FROM cal) AND date > (SELECT max(date) FROM fct_summary_daily)),
     gen AS (SELECT sum(c.v) AS mwh FROM c JOIN du ON du.DUID = c.DUID),
     hd AS (SELECT nullif(24 * count(DISTINCT date), 0) AS h FROM fct_region_daily
            WHERE date IN (SELECT date FROM cal) AND REGIONID IN (SELECT Region FROM du)),
     hm AS (SELECT count(DISTINCT (date, time)) / 12 AS h FROM fct_region
            WHERE date IN (SELECT date FROM cal) AND date > (SELECT max(date) FROM fct_region_daily) AND REGIONID IN (SELECT Region FROM du)),
     h AS (SELECT CASE WHEN hd.h IS NULL AND nullif(hm.h, 0) IS NULL THEN NULL ELSE coalesce(hd.h, 0) + coalesce(hm.h, 0) END AS hours FROM hd, hm)
SELECT gen.mwh / nullif(h.hours, 0) AS avg FROM gen, h
