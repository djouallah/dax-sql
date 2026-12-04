-- DIVIDE([Demand MWh], [Hours]) per day; whole days from fct_region_daily, after its newest day
-- the 5-minute fct_region.
WITH lr AS (SELECT max(date) AS d FROM fct_region_daily),
days AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13'),
dd AS (SELECT date, 24 * sum(demand) AS mwh, 24 * count(DISTINCT date) AS hrs FROM fct_region_daily GROUP BY date),
ff AS (SELECT r.date, round(sum(r.demand) / 12, 4) AS mwh, count(DISTINCT (r.date, r.time)) / 12 AS hrs
       FROM fct_region r, lr WHERE r.date > lr.d GROUP BY r.date),
m AS (
  SELECT days.date,
    CASE WHEN dd.mwh IS NULL AND ff.mwh IS NULL THEN NULL ELSE coalesce(dd.mwh, 0) + coalesce(ff.mwh, 0) END AS mwh,
    CASE WHEN dd.hrs IS NULL AND ff.hrs IS NULL THEN NULL ELSE coalesce(dd.hrs, 0) + coalesce(ff.hrs, 0) END AS hrs
  FROM days LEFT JOIN dd ON dd.date = days.date LEFT JOIN ff ON ff.date = days.date)
SELECT date, CAST(mwh AS DOUBLE) / nullif(hrs, 0) AS v FROM m WHERE mwh IS NOT NULL AND nullif(hrs, 0) IS NOT NULL
