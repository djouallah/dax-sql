-- DIVIDE([Emissions t], [Generation MWh] of the units with a CO2eFactor) per day, 2026-08-07..13.
WITH lw AS (SELECT max(date) AS d FROM fct_summary_daily),
days AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13'),
dd AS (SELECT s.date, sum(s.output_mwh * u.CO2eFactor) AS em,
              sum(CASE WHEN u.CO2eFactor IS NOT NULL THEN s.output_mwh END) AS gen
       FROM fct_summary_daily s JOIN dim_duid u ON u.DUID = s.DUID GROUP BY s.date),
ff AS (SELECT f.date, round(sum(CAST(greatest(f.mw, 0) AS DOUBLE) * u.CO2eFactor) / 12, 4) AS em,
              CAST(sum(CASE WHEN u.CO2eFactor IS NOT NULL THEN greatest(f.mw, 0) END) AS DOUBLE) / 12 AS gen
       FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID, lw WHERE f.date > lw.d GROUP BY f.date),
m AS (SELECT days.date,
        CASE WHEN dd.em IS NULL AND ff.em IS NULL THEN NULL ELSE coalesce(dd.em, 0) + coalesce(ff.em, 0) END AS em,
        CASE WHEN dd.gen IS NULL AND ff.gen IS NULL THEN NULL ELSE coalesce(dd.gen, 0) + coalesce(ff.gen, 0) END AS gen
      FROM days LEFT JOIN dd ON dd.date = days.date LEFT JOIN ff ON ff.date = days.date)
SELECT date, em / nullif(gen, 0) FROM m WHERE em IS NOT NULL AND nullif(gen, 0) IS NOT NULL
