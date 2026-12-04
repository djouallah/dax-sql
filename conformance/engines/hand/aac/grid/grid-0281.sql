SELECT date, count(DISTINCT date) AS v FROM fct_summary
WHERE date IN (DATE '2026-08-11', DATE '2026-07-28') OR coalesce(price, 0) = 242.28 GROUP BY date
