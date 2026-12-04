-- [Units], 1 year to 2026-08-11 (wind): no fct_summary column filtered, so the DUIDs of fct_summary_daily in the
-- range together with fct_summary's after the daily table's newest day; rooftop solar left out. None: BLANK.
WITH lastd AS (SELECT max(CAST(date AS DATE)) AS d FROM fct_summary_daily),
u AS (
  SELECT s.DUID FROM fct_summary_daily s LEFT JOIN dim_duid d ON d.DUID = s.DUID
  WHERE CAST(s.date AS DATE) >= DATE '2026-07-28' AND CAST(s.date AS DATE) <= DATE '2026-08-11' AND d.FuelSourceDescriptor = 'Wind' AND coalesce(d.FuelSourceDescriptor, '') <> 'Rooftop solar'
  UNION
  SELECT s.DUID FROM fct_summary s LEFT JOIN dim_duid d ON d.DUID = s.DUID, lastd
  WHERE CAST(s.date AS DATE) >= DATE '2026-07-28' AND CAST(s.date AS DATE) <= DATE '2026-08-11'
    AND CAST(s.date AS DATE) > lastd.d AND d.FuelSourceDescriptor = 'Wind' AND coalesce(d.FuelSourceDescriptor, '') <> 'Rooftop solar')
SELECT NULLIF(count(*), 0) FROM u
