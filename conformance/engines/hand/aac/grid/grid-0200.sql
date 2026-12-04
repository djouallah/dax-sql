SELECT time, count(DISTINCT date) AS v FROM fct_summary
WHERE cutoff IS NULL OR cutoff < TIMESTAMP '2026-08-08 04:00:00' OR date = DATE '2026-08-12' GROUP BY time
