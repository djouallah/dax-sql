SELECT c.month, round(sum(f.wind_available) / 12, 4) AS v FROM fct_region f JOIN dim_calendar c ON c.date = f.date
WHERE coalesce(f.solar_available, 0) >= 1308.35 GROUP BY c.month
