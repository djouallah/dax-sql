-- [Demand with rooftop MWh] per dim_calendar date of the range. Nothing reads 5 minutes (no dim_time
-- or fct_region column filter), and the range ends before the newest whole regional day, so
-- [Demand MWh] = 24 * SUM(fct_region_daily[demand]); when it is not blank, add the rooftop solar
-- units' [Generation MWh] (SUM(fct_summary_daily[output_mwh]), the range ending on or before the
-- newest whole day), blank as 0. dim_region[Region] = "SA1" filters fct_region_daily, and dim_duid through the both-ways relationship. Blank days are dropped.
WITH d AS (
  SELECT date, 24 * sum(demand) AS dem FROM fct_region_daily
  WHERE date >= DATE '2026-07-28' AND date <= DATE '2026-08-11' AND REGIONID = 'SA1'
  GROUP BY date),
r AS (
  SELECT f.date, sum(f.output_mwh) AS roof FROM fct_summary_daily f JOIN dim_duid u ON u.DUID = f.DUID
  WHERE u.FuelSourceDescriptor = 'Rooftop solar' AND u.Region = 'SA1'
    AND f.date >= DATE '2026-07-28' AND f.date <= DATE '2026-08-11'
  GROUP BY f.date)
SELECT c.date, CAST(d.dem AS DOUBLE) + coalesce(r.roof, 0) AS demand
FROM dim_calendar c JOIN d ON d.date = c.date LEFT JOIN r ON r.date = c.date
WHERE d.dem IS NOT NULL
ORDER BY c.date
