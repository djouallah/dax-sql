-- The curtailment chart (1 year to 2026-08-11, region SA1): wind and solar curtailed and available MWh per year, month and
-- fct_curtailment_region[fuel], rate = DIVIDE(100 * curtailed, available).
-- SUMMARIZECOLUMNS keeps the combinations that have rows.
SELECT c.year, c.month, r.fuel,
       sum(r.curtailed_mwh), sum(r.available_mwh),
       100 * sum(r.curtailed_mwh) / NULLIF(sum(r.available_mwh), 0)
FROM fct_curtailment_region r JOIN dim_calendar c ON CAST(c.date AS DATE) = CAST(r.date AS DATE)
WHERE CAST(c.date AS DATE) >= DATE '2025-08-11' AND CAST(c.date AS DATE) <= DATE '2026-08-11'
  AND r.REGIONID = 'SA1'
GROUP BY ALL
ORDER BY ALL
