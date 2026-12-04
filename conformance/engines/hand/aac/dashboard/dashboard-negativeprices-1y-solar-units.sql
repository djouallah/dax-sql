-- Per region of fct_region_daily (2025-08-11 to 2026-08-11, fuel Solar, units HPR1 BALDHWF1): 100 * AVERAGEX(rows, IF(price < 0, 1, 0)) (a blank price is not
-- below 0: it counts as 0) and MIN(price). A dim_duid filter reaches dim_region (both directions), and the facts.
SELECT REGIONID, 100 * avg(CASE WHEN price < 0 THEN 1 ELSE 0 END) AS pct, min(price) AS lowest
FROM fct_region_daily
WHERE date BETWEEN DATE '2025-08-11' AND DATE '2026-08-11' AND (REGIONID IN (SELECT Region FROM dim_duid WHERE FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1')))
GROUP BY REGIONID
ORDER BY REGIONID
