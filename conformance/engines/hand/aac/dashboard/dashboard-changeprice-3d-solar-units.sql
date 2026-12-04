-- [Average price change] over the 3 days to 2026-08-11 (fuel Solar, units HPR1 BALDHWF1) against the 3 days before (DATESBETWEEN: the
-- calendar's dates, whatever the filters). Hours / Generation MWh / Average price read the daily tables
-- up to their newest day and the 5-minute tables after it. dim_duid <-> dim_region filter each other
-- (both directions): a filter on either filters both, and every fact through them.
WITH sel AS (SELECT CAST(date AS DATE) AS date FROM dim_calendar
             WHERE CAST(date AS DATE) >= DATE '2026-08-09' AND CAST(date AS DATE) <= DATE '2026-08-11'),
rng AS (SELECT min(date) AS first, date_diff('day', min(date), max(date)) + 1 AS days FROM sel),
periods AS (
  SELECT 'now' AS p, date FROM sel
  UNION ALL
  SELECT 'before', CAST(c.date AS DATE) FROM dim_calendar c, rng
  WHERE CAST(c.date AS DATE) BETWEEN rng.first - to_days(CAST(rng.days AS INTEGER)) AND rng.first - to_days(1)),
lastd AS (SELECT max(CAST(date AS DATE)) AS d FROM fct_summary_daily),
lastr AS (SELECT max(CAST(date AS DATE)) AS d FROM fct_region_daily),
dsel AS (SELECT * FROM dim_duid WHERE (FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1'))
         AND (NOT FALSE OR Region IN (SELECT Region FROM dim_region WHERE TRUE))),
rsel AS (SELECT * FROM dim_region WHERE (TRUE)
         AND (NOT TRUE OR Region IN (SELECT Region FROM dim_duid WHERE FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1')))),
-- generation rows: whole days from the daily table, 5-minute rows (MW / 12) after its newest day
gen_rows AS (
  SELECT p.p, s.DUID, s.output_mwh AS mwh FROM fct_summary_daily s JOIN periods p ON CAST(s.date AS DATE) = p.date
  UNION ALL
  SELECT p.p, s.DUID, greatest(s.mw, 0) / 12 FROM fct_summary s JOIN periods p ON CAST(s.date AS DATE) = p.date, lastd
  WHERE CAST(s.date AS DATE) > lastd.d),
gen AS (
  SELECT g.p,
         sum(g.mwh) AS gen,
         sum(g.mwh) FILTER (WHERE d.Renewable) AS gen_renew,
         sum(g.mwh) FILTER (WHERE coalesce(d.Storage, FALSE) = FALSE) AS gen_nostore,
         sum(g.mwh) FILTER (WHERE d.CO2eFactor IS NOT NULL) AS gen_co2,
         sum(g.mwh * d.CO2eFactor) AS emis
  FROM gen_rows g LEFT JOIN dsel d ON d.DUID = g.DUID
  WHERE NOT TRUE OR d.DUID IS NOT NULL
  GROUP BY g.p),
reg_rows AS (
  SELECT p.p, r.REGIONID, CAST(r.date AS DATE) AS date, NULL::INTEGER AS time, 288 * r.price AS price_sum, CASE WHEN r.price IS NOT NULL THEN 288 END AS price_n
  FROM fct_region_daily r JOIN periods p ON CAST(r.date AS DATE) = p.date
  UNION ALL
  SELECT p.p, r.REGIONID, CAST(r.date AS DATE), r.time, r.price, CASE WHEN r.price IS NOT NULL THEN 1 END
  FROM fct_region r JOIN periods p ON CAST(r.date AS DATE) = p.date, lastr
  WHERE CAST(r.date AS DATE) > lastr.d),
reg AS (
  SELECT p,
         NULLIF(24 * count(DISTINCT date) FILTER (WHERE time IS NULL), 0) AS h_days,
         NULLIF(count(DISTINCT (date, time)) FILTER (WHERE time IS NOT NULL), 0) / 12 AS h_5min,
         -- (288 * SUM(currency)) / (288 * COUNT): a currency, 4 decimals
         round(sum(price_sum) / NULLIF(sum(price_n), 0), 4) AS price
  FROM reg_rows WHERE NOT TRUE OR REGIONID IN (SELECT Region FROM rsel)
  GROUP BY p),
per AS (
  SELECT pp.p,
         CASE WHEN r.h_days IS NULL AND r.h_5min IS NULL THEN NULL ELSE coalesce(r.h_days, 0) + coalesce(r.h_5min, 0) END AS hours,
         r.price, g.gen, g.emis,
         g.emis / NULLIF(g.gen_co2, 0) AS emis_int,
         100 * coalesce(g.gen_renew, 0) / NULLIF(g.gen_nostore, 0) AS renew
  FROM (SELECT 'now' AS p UNION ALL SELECT 'before') pp
  LEFT JOIN gen g ON g.p = pp.p LEFT JOIN reg r ON r.p = pp.p),
per2 AS (SELECT *, gen / NULLIF(hours, 0) AS avg_mw FROM per),
n AS (SELECT * FROM per2 WHERE p = 'now'),
b AS (SELECT * FROM per2 WHERE p = 'before'),
w AS (SELECT coalesce(n.hours, 0) = 24 * rng.days AND coalesce(b.hours, 0) = 24 * rng.days AS whole FROM n, b, rng)
SELECT CASE WHEN w.whole AND (n.price IS NOT NULL OR b.price IS NOT NULL) THEN coalesce(n.price, 0) - coalesce(b.price, 0) END FROM n, b, w
