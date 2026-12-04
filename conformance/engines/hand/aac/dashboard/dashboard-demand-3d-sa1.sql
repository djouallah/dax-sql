-- [Demand with rooftop MW] per dim_calendar date and dim_time time of the range: [Demand MW] is
-- SUM(fct_region[demand]) when no row of the cell has a blank demand (else blank); when not blank,
-- add the rooftop solar units' [Generation MW] = SUMX(fct_summary, MAX(mw, 0)), blank as 0.
-- dim_region[Region] = "SA1" filters fct_region_daily, and dim_duid through the both-ways relationship. Blank cells are dropped.
WITH d AS (
  SELECT date, time, CASE WHEN count(demand) = count(*) THEN sum(demand) END AS dem FROM fct_region
  WHERE date >= DATE '2026-08-09' AND date <= DATE '2026-08-11' AND REGIONID = 'SA1'
  GROUP BY date, time),
r AS (
  SELECT CAST(f.date AS DATE) AS date, f.time, sum(greatest(f.mw, 0)) AS roof
  FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID
  WHERE u.FuelSourceDescriptor = 'Rooftop solar' AND u.Region = 'SA1'
    AND f.date >= DATE '2026-08-09' AND f.date <= DATE '2026-08-11'
  GROUP BY ALL)
SELECT c.date, t.time, d.dem + coalesce(r.roof, 0) AS demand
FROM d JOIN dim_calendar c ON c.date = d.date JOIN dim_time t ON t.time = d.time
LEFT JOIN r ON r.date = d.date AND r.time = d.time
WHERE d.dem IS NOT NULL
ORDER BY c.date, t.time
