-- [Generation MW on an average day]: the 5-minute output per fuel and time of day over the days with
-- output. dim_duid[Storage] = FALSE keeps a blank Storage too (BLANK = FALSE).
WITH du AS (SELECT DUID, FuelSourceDescriptor AS fuel FROM dim_duid WHERE NOT coalesce(Storage, FALSE) AND FuelSourceDescriptor = 'Wind'),
     f AS (SELECT * FROM fct_summary WHERE date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11' AND TRUE)
SELECT du.fuel, f.time, round(sum(greatest(f.mw, 0))::DOUBLE / count(DISTINCT f.date), 4)::DECIMAL(19, 4) AS mw  -- a fixed decimal: 4 places
FROM f JOIN du ON du.DUID = f.DUID
GROUP BY du.fuel, f.time
ORDER BY f.time, lower(du.fuel) NULLS FIRST
