SELECT c.year, f.date, count(DISTINCT f.date) AS v FROM fct_summary f JOIN dim_calendar c ON f.date = c.date
GROUP BY c.year, f.date
