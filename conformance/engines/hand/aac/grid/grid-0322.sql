SELECT r.Region, round(sum(f.wind_available) / 12, 4) AS v FROM fct_region f LEFT JOIN dim_region r ON r.Region = f.REGIONID
WHERE f.wind_curtailed = 77.15 GROUP BY r.Region
