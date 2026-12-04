-- [Generation MWh] per calendar date (2026-07-28 to 2026-08-11), fuel Solar and Rooftop solar, region SA1: no 5-minute column filtered, so
-- SUM(fct_summary_daily[output_mwh]) plus, after the daily table's newest day, SUMX(fct_summary, MAX(mw, 0)) / 12.
-- A dim_region filter reaches dim_duid, and dim_duid the facts. Dates with no rows dropped.
WITH lastd AS (SELECT max(date) AS d FROM fct_summary_daily),
cal AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'),
-- generation rows: fct_summary_daily up to its newest day, fct_summary's 5-minute rows (MAX(mw, 0) / 12) after it
gen_rows AS (
  SELECT s.date, s.DUID, s.output_mwh AS mwh, 1 AS daily FROM fct_summary_daily s
  UNION ALL
  SELECT s.date, s.DUID, CAST(greatest(s.mw, 0) AS DOUBLE), 0 FROM fct_summary s, lastd WHERE s.date > lastd.d),
g AS (SELECT g.date, g.daily, g.mwh, d.* EXCLUDE (DUID) FROM gen_rows g LEFT JOIN dim_duid d ON d.DUID = g.DUID),
v AS (SELECT date, CASE WHEN count(*) FILTER (WHERE daily = 1) = 0 THEN NULL ELSE coalesce(sum(mwh) FILTER (WHERE daily = 1), 0) END AS dsum,
             sum(mwh) FILTER (WHERE daily = 0) AS fsum
      FROM g WHERE FuelSourceDescriptor IN ('Solar', 'Rooftop solar') AND Region = 'SA1' GROUP BY date)
SELECT c.date, CASE WHEN v.dsum IS NULL AND v.fsum IS NULL THEN NULL ELSE coalesce(v.dsum, 0) + coalesce(v.fsum, 0) / 12 END AS mwh
FROM cal c JOIN v ON v.date = c.date
WHERE v.dsum IS NOT NULL OR v.fsum IS NOT NULL
ORDER BY c.date
