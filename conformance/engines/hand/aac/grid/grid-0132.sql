SELECT c.month, round(avg(f.price), 4) AS v
FROM fct_summary f JOIN dim_calendar c ON c.date = f.date
WHERE c.date IS NOT NULL AND c.date <> DATE '2026-08-10' GROUP BY c.month
