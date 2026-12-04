-- fct_region's date is filtered: [Average price] reads the 5-minute rows, AVERAGE(price) per date and hour
-- (a fixed decimal, 4 places), rows with no price dropped. dim_duid filters dim_region both ways, dim_region fct_region.
SELECT r.date, t.hour, round(avg(r.price), 4)::DECIMAL(19, 4) AS price
FROM fct_region r LEFT JOIN dim_time t ON t.time = r.time
WHERE r.date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11'
  AND (r.REGIONID IN (SELECT Region FROM dim_duid WHERE FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1')))
GROUP BY r.date, t.hour
HAVING avg(r.price) IS NOT NULL
ORDER BY 1, 2
