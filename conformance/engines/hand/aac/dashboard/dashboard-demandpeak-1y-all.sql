-- TOPN(1) of the demand line (see dashboard-demand-1y-all): the rows with the largest
-- [Demand with rooftop MWh], ties all kept. No region filter.
WITH d AS (
  SELECT date, 24 * sum(demand) AS dem FROM fct_region_daily
  WHERE date >= DATE '2026-07-28' AND date <= DATE '2026-08-11' 
  GROUP BY date),
r AS (
  SELECT f.date, sum(f.output_mwh) AS roof FROM fct_summary_daily f JOIN dim_duid u ON u.DUID = f.DUID
  WHERE u.FuelSourceDescriptor = 'Rooftop solar' 
    AND f.date >= DATE '2026-07-28' AND f.date <= DATE '2026-08-11'
  GROUP BY f.date),
line AS (
  SELECT c.date, CAST(d.dem AS DOUBLE) + coalesce(r.roof, 0) AS demand
  FROM dim_calendar c JOIN d ON d.date = c.date LEFT JOIN r ON r.date = c.date
  WHERE d.dem IS NOT NULL)
SELECT date, demand FROM line WHERE demand = (SELECT max(demand) FROM line)
ORDER BY demand DESC, date
