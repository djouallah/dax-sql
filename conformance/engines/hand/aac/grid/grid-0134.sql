SELECT c.month, f.time, round(avg(f.mw), 4) AS v
FROM fct_summary f JOIN dim_calendar c ON c.date = f.date
WHERE c.date IS NOT NULL GROUP BY c.month, f.time
