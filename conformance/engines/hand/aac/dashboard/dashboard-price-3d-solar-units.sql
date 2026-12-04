-- fct_region's date is filtered: [Average price] reads the 5-minute rows, AVERAGE(price), per interval
-- and region, with the regions' total per interval.
WITH reg AS (SELECT Region FROM dim_region WHERE Region IN (SELECT Region FROM dim_duid WHERE FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1'))),
     f AS (SELECT * FROM fct_region WHERE date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11'
           AND REGIONID IN (SELECT Region FROM reg)),
     r AS (SELECT date, time, REGIONID AS g, avg(price) AS a, grouping(REGIONID) = 1 AS is_total
           FROM f GROUP BY GROUPING SETS ((date, time, REGIONID), (date, time)))
SELECT date, time, g, round(a, 4)::DECIMAL(19, 4) AS avg_price, is_total
FROM r WHERE a IS NOT NULL
ORDER BY date, time, g NULLS FIRST, is_total
