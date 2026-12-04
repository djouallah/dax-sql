SELECT c.year, count(DISTINCT f.date) AS v FROM fct_summary f JOIN dim_calendar c ON f.date = c.date
WHERE c.date = DATE '2026-10-03' GROUP BY c.year
