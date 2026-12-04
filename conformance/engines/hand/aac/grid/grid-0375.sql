SELECT c.month, round(sum(f.wind_curtailed) / 12, 4) AS v FROM fct_region f JOIN dim_calendar c ON c.date = f.date
WHERE c.date < DATE '2026-12-13' GROUP BY c.month
