-- heatmap, 1 year to 2026-08-11 (solar-units): [Price at hour], the interval-weighted price, per month and hour. A filter
-- on dim_duid reaches fct_region_hourly through dim_region (both directions): the regions of the units kept.
-- A fixed decimal divided by a whole number is a fixed decimal: 4 places, rounded half away from zero (in whole
-- ten-thousandths, exact).
WITH a AS (
  SELECT CAST(h.month AS DATE) AS date, h.hour AS y,
         CAST(round(sum(CAST(h.price AS DECIMAL(38, 4)) * h.intervals) * 10000) AS HUGEINT) AS num,
         CAST(sum(h.intervals) AS HUGEINT) AS den
  FROM fct_region_hourly h
  WHERE CAST(h.month AS DATE) >= DATE '2025-08-01' AND CAST(h.month AS DATE) <= DATE '2026-08-11' AND h.REGIONID IN (SELECT Region FROM dim_duid d WHERE d.FuelSourceDescriptor = 'Solar' AND d.DUID IN ('HPR1', 'BALDHWF1'))
  GROUP BY ALL)
SELECT date, y, CAST(sign(num) * ((2 * abs(num) + den) // (2 * den)) AS DOUBLE) / 10000 AS price
FROM a WHERE den <> 0
ORDER BY date, y
