SELECT r.Region, f.date, round(sum(f.wind_available) / 12, 4) AS v FROM fct_region f LEFT JOIN dim_region r ON r.Region = f.REGIONID
GROUP BY r.Region, f.date
