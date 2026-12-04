-- [Emissions t] and [Emissions intensity] per fct_summary date and time of the range, with the
-- range's total (ROLLUPADDISSUBTOTAL: date and time blank, "all" true). fct_summary[date] is
-- filtered, so [Reads 5 minutes] holds: emissions = SUMX(fct_summary, MAX(mw, 0) * CO2eFactor) / 12
-- (MAX(mw, 0) is a fixed decimal, so each product and the result are fixed decimals: rounded to 4
-- places; a blank factor gives a blank term); intensity = DIVIDE(emissions, SUM(MAX(mw, 0)) / 12 of the
-- units with a factor), blank on a blank or zero denominator. dim_duid[FuelSourceDescriptor] = "Wind" keeps the wind units.
-- Rows with both measures blank are dropped.
WITH f AS (
  SELECT f.date, f.time, greatest(f.mw, 0) AS mw, u.CO2eFactor
  FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID
  WHERE f.date >= DATE '2026-08-09' AND f.date <= DATE '2026-08-11' AND u.FuelSourceDescriptor = 'Wind'),
g AS (
  SELECT date, time, GROUPING(date) = 1 AS is_all,
         round(sum(round(CAST(mw AS DOUBLE) * CO2eFactor, 4)) / 12, 4) AS t,
         CAST(sum(mw) FILTER (WHERE CO2eFactor IS NOT NULL) AS DOUBLE) / 12 AS gen
  FROM f GROUP BY GROUPING SETS ((date, time), ()))
SELECT date, time, is_all, t, CASE WHEN gen IS NULL OR gen = 0 THEN NULL ELSE coalesce(t, 0) / gen END AS i
FROM g
WHERE t IS NOT NULL
ORDER BY date NULLS FIRST, time NULLS FIRST, is_all
