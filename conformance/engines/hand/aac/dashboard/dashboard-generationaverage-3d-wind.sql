-- [Average generation MW], 3 days to 2026-08-11, fuel Wind: fct_summary[date] and fct_region[date] filtered, so
-- both read the 5-minute tables. Generation: MW above zero / 12 of the wind units. Hours: the distinct
-- (date, time) of fct_region / 12, its regions those of the wind units (dim_duid filters dim_region, both directions).
WITH g AS (
  SELECT CAST(sum(greatest(s.mw, 0)) AS DOUBLE) / 12 AS gen
  FROM fct_summary s LEFT JOIN dim_duid d ON d.DUID = s.DUID
  WHERE CAST(s.date AS DATE) >= DATE '2026-08-09' AND CAST(s.date AS DATE) <= DATE '2026-08-11' AND d.FuelSourceDescriptor = 'Wind'),
h AS (
  SELECT count(DISTINCT (CAST(r.date AS DATE), r.time)) / 12 AS hours
  FROM fct_region r
  WHERE CAST(r.date AS DATE) >= DATE '2026-08-09' AND CAST(r.date AS DATE) <= DATE '2026-08-11'
    AND r.REGIONID IN (SELECT Region FROM dim_duid WHERE FuelSourceDescriptor = 'Wind'))
SELECT g.gen / NULLIF(h.hours, 0) FROM g, h
