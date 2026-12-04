SELECT date, 100 * CAST(sum(curtailed_mwh) AS DOUBLE) / nullif(sum(available_mwh), 0) FROM fct_curtailment
WHERE date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13' GROUP BY date
HAVING sum(curtailed_mwh) IS NOT NULL AND nullif(sum(available_mwh), 0) IS NOT NULL
