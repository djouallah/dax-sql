-- dim_duid's units filter dim_region both ways (their regions), which filters fct_region; per region the
-- share of 5-minute rows with a negative price (100 * AVERAGEX of 1/0) and the lowest price.
SELECT REGIONID AS region,
       100 * avg(CASE WHEN price < 0 THEN 1 ELSE 0 END)::DOUBLE AS pct,
       min(price)::DECIMAL(19, 4) AS lowest
FROM fct_region
WHERE date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11'
  AND REGIONID IN (SELECT Region FROM dim_region WHERE Region IN (SELECT Region FROM dim_duid WHERE FuelSourceDescriptor = 'Wind'))
GROUP BY REGIONID
ORDER BY region
