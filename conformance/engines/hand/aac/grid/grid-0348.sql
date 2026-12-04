SELECT c.year, round(sum(f.wind_available) / 12, 4) AS v FROM fct_region f JOIN dim_calendar c ON c.date = f.date
WHERE c.month IS NOT NULL GROUP BY c.year
