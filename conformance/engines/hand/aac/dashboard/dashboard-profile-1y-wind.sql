-- [Average MW at hour]: the hourly table's MWh over the kept months' days (dim_month is filtered by the
-- months only). dim_duid[Storage] = FALSE keeps a blank Storage too (BLANK = FALSE).
WITH du AS (SELECT DUID, FuelSourceDescriptor AS fuel FROM dim_duid WHERE NOT coalesce(Storage, FALSE) AND FuelSourceDescriptor = 'Wind'),
     mo AS (SELECT month, days FROM dim_month WHERE month BETWEEN DATE '2025-08-01' AND DATE '2026-08-11'),
     h AS (SELECT * FROM fct_summary_hourly WHERE month IN (SELECT month FROM mo) AND TRUE),
     r AS (SELECT du.fuel, h.hour, sum(h.mwh) AS mwh FROM h JOIN du ON du.DUID = h.DUID GROUP BY du.fuel, h.hour)
SELECT fuel, hour, round(mwh::DOUBLE / nullif((SELECT sum(days) FROM mo), 0), 4)::DECIMAL(19, 4) AS mw  -- a fixed decimal: 4 places
FROM r WHERE mwh IS NOT NULL
ORDER BY hour, lower(fuel) NULLS FIRST
