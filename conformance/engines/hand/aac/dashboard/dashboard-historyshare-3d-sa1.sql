-- [Renewable share] per calendar date (2026-07-28 to 2026-08-11), region SA1: DIVIDE(100 * COALESCE(generation of
-- Renewable units, 0), generation of units whose Storage = FALSE (a blank Storage equals FALSE: the blank row,
-- for facts with no unit, too)). Generation: fct_summary_daily up to its newest day, the 5-minute rows / 12 after it.
WITH lastd AS (SELECT max(date) AS d FROM fct_summary_daily),
cal AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'),
-- generation rows: fct_summary_daily up to its newest day, fct_summary's 5-minute rows (MAX(mw, 0) / 12) after it
gen_rows AS (
  SELECT s.date, s.DUID, s.output_mwh AS mwh, 1 AS daily FROM fct_summary_daily s
  UNION ALL
  SELECT s.date, s.DUID, CAST(greatest(s.mw, 0) AS DOUBLE), 0 FROM fct_summary s, lastd WHERE s.date > lastd.d),
g AS (SELECT g.date, g.daily, g.mwh, d.* EXCLUDE (DUID) FROM gen_rows g LEFT JOIN dim_duid d ON d.DUID = g.DUID),
gd AS (SELECT * FROM g WHERE Region = 'SA1'),
v AS (SELECT date,
             sum(mwh) FILTER (WHERE daily = 1 AND Renewable) AS rd, sum(mwh) FILTER (WHERE daily = 0 AND Renewable) AS rf,
             sum(mwh) FILTER (WHERE daily = 1 AND coalesce(Storage, FALSE) = FALSE) AS nd,
             sum(mwh) FILTER (WHERE daily = 0 AND coalesce(Storage, FALSE) = FALSE) AS nf
      FROM gd GROUP BY date),
w AS (SELECT date,
             CASE WHEN rd IS NULL AND rf IS NULL THEN NULL ELSE coalesce(rd, 0) + coalesce(rf, 0) / 12 END AS ren,
             CASE WHEN nd IS NULL AND nf IS NULL THEN NULL ELSE coalesce(nd, 0) + coalesce(nf, 0) / 12 END AS den
      FROM v),
o AS (SELECT c.date, 100 * coalesce(w.ren, 0) / NULLIF(w.den, 0) AS re FROM cal c JOIN w ON w.date = c.date)
SELECT * FROM o WHERE re IS NOT NULL ORDER BY date
