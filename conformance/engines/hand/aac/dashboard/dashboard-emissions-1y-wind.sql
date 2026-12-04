-- [Emissions t] and [Emissions intensity] per dim_calendar date of the range, with the range's total
-- (ROLLUPADDISSUBTOTAL: date blank, "all" true). The filter is on dim_calendar, so nothing reads
-- 5 minutes, and the range ends on the newest whole day (MAX(fct_summary_daily[date])): the
-- 5-minute part is blank. Emissions = SUMX(fct_summary_daily, output_mwh * CO2eFactor) (a blank
-- factor gives a blank term, all blank is blank); intensity = DIVIDE(emissions, SUM(output_mwh) of
-- the units with a factor), blank on a blank or zero denominator. dim_duid[FuelSourceDescriptor] = "Wind" keeps the wind units.
-- Rows with both measures blank are dropped.
WITH f AS (
  SELECT f.date, f.output_mwh, u.CO2eFactor
  FROM fct_summary_daily f JOIN dim_duid u ON u.DUID = f.DUID
  WHERE f.date >= DATE '2026-07-28' AND f.date <= DATE '2026-08-11' AND u.FuelSourceDescriptor = 'Wind'),
g AS (
  SELECT date, GROUPING(date) = 1 AS is_all,
         sum(output_mwh * CO2eFactor) AS t,
         sum(output_mwh) FILTER (WHERE CO2eFactor IS NOT NULL) AS gen
  FROM f GROUP BY GROUPING SETS ((date), ()))
SELECT date, is_all, t, CASE WHEN gen IS NULL OR gen = 0 THEN NULL ELSE coalesce(t, 0) / gen END AS i
FROM g
WHERE t IS NOT NULL
ORDER BY date NULLS FIRST, is_all
