-- fct_region rows whose date is not in dim_calendar go to the blank year
SELECT c.year, round(sum(f.wind_available) / 12, 4) AS v FROM fct_region f LEFT JOIN dim_calendar c ON c.date = f.date GROUP BY c.year
