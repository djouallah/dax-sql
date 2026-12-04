-- No fct_region column is filtered: [Average price] reads the daily rows, 288 intervals a day, and the
-- 5-minute rows after the newest whole day, per date and region, with the regions' total per date.
WITH cal AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'),
     reg AS (SELECT Region FROM dim_region WHERE Region IN (SELECT Region FROM dim_duid WHERE FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1'))),
     c AS (SELECT date, REGIONID, 288 * price AS s, CASE WHEN price IS NOT NULL THEN 288 END AS n FROM fct_region_daily
           WHERE date IN (SELECT date FROM cal)
           UNION ALL
           SELECT date, REGIONID, price, CASE WHEN price IS NOT NULL THEN 1 END FROM fct_region
           WHERE date IN (SELECT date FROM cal) AND date > (SELECT max(date) FROM fct_region_daily)),
     r AS (SELECT c.date, c.REGIONID AS g, grouping(c.REGIONID) = 1 AS is_total, sum(c.s) AS s, sum(c.n) AS n
           FROM c JOIN reg ON reg.Region = c.REGIONID
           GROUP BY GROUPING SETS ((c.date, c.REGIONID), (c.date)))
-- A fixed decimal (4 places), rounded half away from zero, from the exact sums: x is the sum in ten-thousandths.
SELECT date, g, is_total,
       (sign(x) * ((2 * abs(x) + n) // (2 * n)) / 10000)::DECIMAL(19, 4) AS avg_price
FROM (SELECT *, (s * 10000)::HUGEINT AS x FROM r WHERE s IS NOT NULL AND n > 0)
ORDER BY date, g NULLS FIRST, is_total
