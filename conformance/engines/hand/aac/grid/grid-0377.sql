SELECT c.month, f.date, min(f.price) AS v FROM fct_region f JOIN dim_calendar c ON c.date = f.date GROUP BY c.month, f.date
