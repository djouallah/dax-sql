-- fct_region rows whose REGIONID is not in dim_region fall on its blank row
SELECT r.Region, round(sum(f.wind_available) / 12, 4) AS v FROM fct_region f LEFT JOIN dim_region r ON r.Region = f.REGIONID GROUP BY r.Region
