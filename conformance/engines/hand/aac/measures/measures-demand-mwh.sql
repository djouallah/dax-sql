WITH lr AS (SELECT max(date) AS d FROM fct_region_daily),
days AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13'),
dd AS (SELECT date, 24 * sum(demand) AS v FROM fct_region_daily GROUP BY date),
ff AS (SELECT r.date, round(sum(r.demand) / 12, 4) AS v FROM fct_region r, lr WHERE r.date > lr.d GROUP BY r.date),
m AS (SELECT days.date, CASE WHEN dd.v IS NULL AND ff.v IS NULL THEN NULL ELSE coalesce(dd.v, 0) + coalesce(ff.v, 0) END AS v
      FROM days LEFT JOIN dd ON dd.date = days.date LEFT JOIN ff ON ff.date = days.date)
SELECT date, v FROM m WHERE v IS NOT NULL
