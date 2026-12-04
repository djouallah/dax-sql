-- Emissions intensity (tonnes / MWh of units with a CO2e factor) of the calendar days selected against the
-- same number of days before; only when both periods have every hour of the regions the units filter reaches
-- (dim_duid filters dim_region both ways). Whole days from the daily tables, 5-minute rows after the newest
-- whole day added; no 5-minute filter.
WITH cal AS (SELECT min(date) AS first, max(date) AS lastd, datediff('day', min(date), max(date)) + 1 AS days
             FROM dim_calendar WHERE date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11'),
per AS (SELECT 'now' AS p, first AS a, lastd AS b, days FROM cal
        UNION ALL SELECT 'before', first - days * INTERVAL 1 DAY, first - INTERVAL 1 DAY, days FROM cal),
lastd AS (SELECT max(date) AS d FROM fct_summary_daily),
lastr AS (SELECT max(date) AS d FROM fct_region_daily),
reg AS (SELECT DISTINCT d.Region FROM dim_duid d WHERE d.FuelSourceDescriptor = 'Solar' AND d.DUID IN ('HPR1', 'BALDHWF1')),
gen AS (
  SELECT per.p, CAST(x.output_mwh AS DOUBLE) AS mwh, d.CO2eFactor AS co2
  FROM per, fct_summary_daily x JOIN dim_duid d ON d.DUID = x.DUID
  WHERE x.date BETWEEN per.a AND per.b AND d.FuelSourceDescriptor = 'Solar' AND d.DUID IN ('HPR1', 'BALDHWF1')
  UNION ALL
  SELECT per.p, greatest(CAST(s.mw AS DOUBLE), 0) / 12, d.CO2eFactor
  FROM per, lastd, fct_summary s JOIN dim_duid d ON d.DUID = s.DUID
  WHERE s.date BETWEEN per.a AND per.b AND s.date > lastd.d AND d.FuelSourceDescriptor = 'Solar' AND d.DUID IN ('HPR1', 'BALDHWF1')),
inten AS (
  SELECT per.p, sum(mwh * co2) / nullif(sum(mwh) FILTER (WHERE co2 IS NOT NULL), 0) AS v
  FROM per LEFT JOIN gen ON gen.p = per.p GROUP BY per.p),
hrs AS (
  SELECT per.p, per.days,
    CASE WHEN dd.n IS NULL AND ff.n IS NULL THEN NULL ELSE 24 * coalesce(dd.n, 0) + coalesce(ff.n, 0) / 12 END AS h
  FROM per
  LEFT JOIN (SELECT per.p, nullif(count(DISTINCT rd.date), 0) AS n FROM per, fct_region_daily rd
             WHERE rd.date BETWEEN per.a AND per.b AND rd.REGIONID IN (SELECT Region FROM reg) GROUP BY per.p) dd ON dd.p = per.p
  LEFT JOIN (SELECT per.p, nullif(count(DISTINCT (fr.date, fr.time)), 0) AS n FROM per, lastr, fct_region fr
             WHERE fr.date BETWEEN per.a AND per.b AND fr.date > lastr.d AND fr.REGIONID IN (SELECT Region FROM reg) GROUP BY per.p) ff ON ff.p = per.p)
SELECT CASE WHEN hn.h = 24 * hn.days AND hb.h = 24 * hb.days
            THEN 100 * (coalesce(n.v, 0) - coalesce(b.v, 0)) / nullif(b.v, 0) END
FROM inten n, inten b, hrs hn, hrs hb
WHERE n.p = 'now' AND b.p = 'before' AND hn.p = 'now' AND hb.p = 'before'
