-- TOPN(1) of the 5-minute demand line (see dashboard-demand-3d-all): the cells with the largest
-- [Demand with rooftop MW], ties all kept. No region filter.
WITH d AS (
  SELECT date, time, CASE WHEN count(demand) = count(*) THEN sum(demand) END AS dem FROM fct_region
  WHERE date >= DATE '2026-08-09' AND date <= DATE '2026-08-11' 
  GROUP BY date, time),
r AS (
  SELECT CAST(f.date AS DATE) AS date, f.time, sum(greatest(f.mw, 0)) AS roof
  FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID
  WHERE u.FuelSourceDescriptor = 'Rooftop solar' 
    AND f.date >= DATE '2026-08-09' AND f.date <= DATE '2026-08-11'
  GROUP BY ALL),
line AS (
  SELECT d.date, d.time, d.dem + coalesce(r.roof, 0) AS demand
  FROM d LEFT JOIN r ON r.date = d.date AND r.time = d.time
  WHERE d.dem IS NOT NULL)
SELECT date, time, demand FROM line WHERE demand = (SELECT max(demand) FROM line)
ORDER BY demand DESC, date, time
