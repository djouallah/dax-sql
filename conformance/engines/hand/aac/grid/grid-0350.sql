SELECT c.year, f.REGIONID, round(sum(f.wind_available) / 12, 4) AS v FROM fct_region f LEFT JOIN dim_calendar c ON c.date = f.date
GROUP BY c.year, f.REGIONID
