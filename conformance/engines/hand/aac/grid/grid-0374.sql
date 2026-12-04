-- fct_region rows whose date is in dim_calendar
SELECT c.month, round(sum(f.solar_available) / 12, 4) AS v FROM fct_region f JOIN dim_calendar c ON c.date = f.date GROUP BY c.month
