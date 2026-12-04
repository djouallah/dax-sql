SELECT c.year, round(sum(f.solar_available) / 12, 4) AS v FROM fct_region f LEFT JOIN dim_calendar c ON c.date = f.date
WHERE f.solar_curtailed IS NOT NULL GROUP BY c.year
