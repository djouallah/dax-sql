-- [Generation MW] = SUMX(fct_summary, MAX(mw, 0)) over the 5-minute rows of 2026-08-11 at 12:00 whose unit's
-- fuel is blank or Diesel; blank when no row is left.
SELECT sum(greatest(f.mw, 0)) AS mw
FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID
WHERE f.date = DATE '2026-08-11' AND f.time = 1200 AND u.Region = 'SA1'
  AND (u.FuelSourceDescriptor IS NULL OR u.FuelSourceDescriptor = '' OR u.FuelSourceDescriptor IN ('Diesel'))
