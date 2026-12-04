SELECT r.Region, round(sum(f.solar_available) / 12, 4) AS v FROM fct_region f JOIN dim_region r ON r.Region = f.REGIONID
WHERE r.State = 'Victoria' GROUP BY r.Region
