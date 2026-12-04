-- The curtailment KPI over 2026-08-09..2026-08-11 (units HPR1 BALDHWF1): curtailed MWh and
-- DIVIDE(100 * curtailed, available); no rows: blank.
SELECT sum(f.curtailed_mwh), 100 * sum(f.curtailed_mwh) / NULLIF(sum(f.available_mwh), 0)
FROM fct_curtailment f JOIN dim_calendar c ON CAST(c.date AS DATE) = CAST(f.date AS DATE)
WHERE CAST(c.date AS DATE) >= DATE '2026-08-09' AND CAST(c.date AS DATE) <= DATE '2026-08-11'
  AND f.DUID IN ('HPR1', 'BALDHWF1')
