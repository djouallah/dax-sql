-- [Charging MWh] per day: daily charging_mwh up to the newest whole day, then the 5-minute MW / 12.
WITH lw AS (SELECT max(date) AS d FROM fct_summary_daily),
days AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13'),
dd AS (SELECT date, sum(charging_mwh) AS v FROM fct_summary_daily GROUP BY date),
ff AS (SELECT f.date, CAST(sum(least(f.mw, 0)) AS DOUBLE) / 12 AS v FROM fct_summary f, lw WHERE f.date > lw.d GROUP BY f.date),
m AS (SELECT days.date, CASE WHEN dd.v IS NULL AND ff.v IS NULL THEN NULL ELSE coalesce(dd.v, 0) + coalesce(ff.v, 0) END AS v
      FROM days LEFT JOIN dd ON dd.date = days.date LEFT JOIN ff ON ff.date = days.date)
SELECT date, v FROM m WHERE v IS NOT NULL
