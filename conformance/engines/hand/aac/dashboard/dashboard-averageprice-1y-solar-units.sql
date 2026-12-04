-- No fct_region column is filtered: [Average price] reads the daily rows, 288 intervals a day, and the
-- 5-minute rows after the newest whole day; dim_duid filters dim_region both ways, which filters the facts.
WITH cal AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'),
     d AS (SELECT sum(price) AS s, count(price) AS n FROM fct_region_daily
           WHERE date IN (SELECT date FROM cal)
            AND REGIONID IN (SELECT Region FROM dim_region WHERE Region IN (SELECT Region FROM dim_duid WHERE FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1')))),
     m AS (SELECT sum(price) AS s, count(price) AS n FROM fct_region
           WHERE date IN (SELECT date FROM cal) AND date > (SELECT max(date) FROM fct_region_daily)
            AND REGIONID IN (SELECT Region FROM dim_region WHERE Region IN (SELECT Region FROM dim_duid WHERE FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1'))))
SELECT CASE WHEN d.s IS NULL AND m.s IS NULL THEN NULL
            ELSE round((288 * coalesce(d.s, 0) + coalesce(m.s, 0)) / nullif(288 * d.n + m.n, 0), 4)::DECIMAL(19, 4) END AS avg  -- fixed decimals: 4 places
FROM d, m
