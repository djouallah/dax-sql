SELECT c.year, count(DISTINCT f.date) AS v FROM fct_summary f JOIN dim_calendar c ON f.date = c.date
WHERE f.cutoff IN (TIMESTAMP '2026-08-04 04:00:00', TIMESTAMP '2026-08-08 04:00:00') GROUP BY c.year
