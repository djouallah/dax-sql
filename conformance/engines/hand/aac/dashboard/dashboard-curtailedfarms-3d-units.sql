-- The farms (dim_duid) that lost the most to curtailment over 2026-08-09..2026-08-11 (units HPR1 BALDHWF1):
-- Curtailed MWh and Curtailment rate per DUID, fuel, station;
-- SUMMARIZECOLUMNS keeps a row when a measure is not blank, FILTER keeps cur > 0, TOPN 15 keeps ties.
WITH f AS (
  SELECT d.DUID, d.FuelSourceDescriptor AS fuel, d.StationName AS station,
         sum(c.curtailed_mwh) AS cur,
         100 * sum(c.curtailed_mwh) / NULLIF(sum(c.available_mwh), 0) AS rate
  FROM fct_curtailment c JOIN dim_duid d ON d.DUID = c.DUID
  WHERE CAST(c.date AS DATE) >= DATE '2026-08-09' AND CAST(c.date AS DATE) <= DATE '2026-08-11'
    AND c.DUID IN ('HPR1', 'BALDHWF1')
  GROUP BY d.DUID, d.FuelSourceDescriptor, d.StationName),
r AS (SELECT *, rank() OVER (ORDER BY cur DESC) AS rk FROM f WHERE cur > 0)
SELECT DUID, fuel, station, cur, rate FROM r WHERE rk <= 15
ORDER BY cur DESC, DUID, fuel, station
