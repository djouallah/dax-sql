SELECT c.month, round(avg(f.price), 4) AS v
FROM fct_summary f JOIN dim_calendar c ON c.date = f.date
WHERE c.date IS NOT NULL AND f.DUID IS NOT NULL AND f.DUID <> '' GROUP BY c.month
