-- The curtailment chart for units HPR1 BALDHWF1 (3 days to 2026-08-11): the farms' Curtailed MWh, Available MWh and
-- Curtailment rate per c.date and dim_duid[FuelSourceDescriptor]
-- (fct_curtailment[DUID] filtered); SUMMARIZECOLUMNS keeps the combinations that have rows.
SELECT c.date, d.FuelSourceDescriptor,
       sum(f.curtailed_mwh), sum(f.available_mwh),
       100 * sum(f.curtailed_mwh) / NULLIF(sum(f.available_mwh), 0)
FROM fct_curtailment f
JOIN dim_calendar c ON CAST(c.date AS DATE) = CAST(f.date AS DATE)
LEFT JOIN dim_duid d ON d.DUID = f.DUID
WHERE CAST(c.date AS DATE) >= DATE '2026-08-09' AND CAST(c.date AS DATE) <= DATE '2026-08-11'
  AND f.DUID IN ('HPR1', 'BALDHWF1')
GROUP BY ALL
ORDER BY 1, 2
