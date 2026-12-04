-- [Demand MW] per time of 2026-08-12 (blank when a region lacks demand) plus rooftop generation MW.
WITH d AS (SELECT time, sum(demand) AS dem FROM fct_region WHERE date = DATE '2026-08-12'
           GROUP BY time HAVING count(demand) = count(*)),
r AS (SELECT f.time, sum(greatest(f.mw, 0)) AS gen FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID
      WHERE f.date = DATE '2026-08-12' AND u.FuelSourceDescriptor = 'Rooftop solar' GROUP BY f.time)
SELECT d.time, d.dem + coalesce(r.gen, 0) FROM d LEFT JOIN r ON r.time = d.time WHERE d.dem IS NOT NULL
