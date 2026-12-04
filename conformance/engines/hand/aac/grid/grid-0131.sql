SELECT c.month, count(DISTINCT f.date) AS v
FROM fct_summary f JOIN dim_calendar c ON c.date = f.date
WHERE c.date IS NOT NULL GROUP BY c.month
