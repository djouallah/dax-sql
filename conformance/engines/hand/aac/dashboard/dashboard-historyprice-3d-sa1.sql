-- Per calendar date (2026-07-28 to 2026-08-11, region SA1): no 5-minute column filtered, so [Average price] and
-- [Average demand MW] read fct_region_daily up to its newest day and fct_region's 5-minute rows after it.
-- Price: (288 * SUM(daily) + SUM(5-min)) / (288 * COUNT(daily) + COUNT(5-min)), a currency (4 places).
-- Demand MW: (24 * SUM(daily demand) + SUM(5-min demand) / 12) / (24 * days + intervals / 12).
WITH lastr AS (SELECT max(date) AS d FROM fct_region_daily),
cal AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'),
dly AS (
  SELECT r.date, 288 * sum(r.price) AS psum, 288 * count(r.price) AS pn,
         24 * sum(r.demand) AS dmwh, 24 * count(DISTINCT r.date) AS hrs
  FROM fct_region_daily r WHERE (r.REGIONID = 'SA1') GROUP BY r.date),
fiv AS (
  SELECT r.date, sum(r.price) AS psum, count(r.price) AS pn,
         round(sum(r.demand) / 12, 4) AS dmwh, count(DISTINCT (r.date, r.time)) / 12 AS hrs
  FROM fct_region r, lastr WHERE r.date > lastr.d AND (r.REGIONID = 'SA1') GROUP BY r.date),
m AS (
  SELECT c.date,
         CASE WHEN d.psum IS NULL AND f.psum IS NULL THEN NULL ELSE coalesce(d.psum, 0) + coalesce(f.psum, 0) END AS psum,
         CASE WHEN d.pn IS NULL AND f.pn IS NULL THEN NULL ELSE coalesce(d.pn, 0) + coalesce(f.pn, 0) END AS pn,
         CASE WHEN d.dmwh IS NULL AND f.dmwh IS NULL THEN NULL ELSE coalesce(d.dmwh, 0) + coalesce(f.dmwh, 0) END AS dmwh,
         CASE WHEN d.hrs IS NULL AND f.hrs IS NULL THEN NULL ELSE coalesce(d.hrs, 0) + coalesce(f.hrs, 0) END AS hrs
  FROM cal c LEFT JOIN dly d ON d.date = c.date LEFT JOIN fiv f ON f.date = c.date),
o AS (SELECT date, round(psum / NULLIF(pn, 0), 4)::DECIMAL(19, 4) AS price,
             CAST(dmwh AS DOUBLE) / NULLIF(hrs, 0) AS demand FROM m)
SELECT * FROM o WHERE price IS NOT NULL OR demand IS NOT NULL ORDER BY date
