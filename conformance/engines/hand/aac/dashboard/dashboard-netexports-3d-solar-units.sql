-- fct_region's columns are filtered: [Net interchange MW] reads the 5-minute rows, AVERAGE(net_interchange),
-- per date, time and region; a blank average drops the row.
SELECT date, time, REGIONID AS region, avg(net_interchange)::DOUBLE AS mw
FROM fct_region
WHERE date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11'
  AND REGIONID IN (SELECT Region FROM dim_region WHERE Region IN (SELECT Region FROM dim_duid WHERE FuelSourceDescriptor = 'Solar' AND DUID IN ('HPR1', 'BALDHWF1')))
GROUP BY date, time, REGIONID
HAVING count(net_interchange) > 0
ORDER BY date, time, region
