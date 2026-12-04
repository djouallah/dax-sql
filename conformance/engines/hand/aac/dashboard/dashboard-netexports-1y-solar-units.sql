-- No fct_region column is filtered: [Net interchange MW] reads the daily rows (288 intervals a day) and the
-- 5-minute rows after the newest whole day, DIVIDE(sum, count) per date and region.
WITH reg AS (SELECT Region FROM dim_region WHERE Region IN (SELECT Region FROM dim_duid WHERE FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1'))),
     cal AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'),
     x AS (SELECT date, REGIONID, 288 * net_interchange AS s, CASE WHEN net_interchange IS NULL THEN 0 ELSE 288 END AS n
           FROM fct_region_daily
           WHERE date IN (SELECT date FROM cal) AND REGIONID IN (SELECT Region FROM reg)
           UNION ALL
           SELECT date, REGIONID, net_interchange, CASE WHEN net_interchange IS NULL THEN 0 ELSE 1 END
           FROM fct_region
           WHERE date IN (SELECT date FROM cal) AND REGIONID IN (SELECT Region FROM reg)
             AND date > (SELECT max(date) FROM fct_region_daily)),
     g AS (SELECT date, REGIONID, sum(s)::DOUBLE AS s, sum(n) AS n FROM x GROUP BY date, REGIONID)
SELECT date, REGIONID AS region, s / n AS mw
FROM g
WHERE n <> 0 AND s IS NOT NULL
ORDER BY date, region
