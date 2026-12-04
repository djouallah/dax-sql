-- blank compares as 0
SELECT date, count(DISTINCT date) AS v FROM fct_summary
WHERE cutoff IN (TIMESTAMP '2026-08-07 04:00:00', TIMESTAMP '2026-08-13 04:00:00') AND coalesce(price, 0) >= 23.43 GROUP BY date
