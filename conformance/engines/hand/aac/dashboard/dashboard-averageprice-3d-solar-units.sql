-- fct_region's date is filtered: [Average price] reads the 5-minute rows, AVERAGE(price), a fixed decimal (4 places).
SELECT round(avg(price), 4)::DECIMAL(19, 4) AS avg
FROM fct_region
WHERE date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11'
  AND REGIONID IN (SELECT Region FROM dim_region WHERE Region IN (SELECT Region FROM dim_duid WHERE FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1')))
