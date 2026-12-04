SELECT r.Region, f.REGIONID, round(sum(f.solar_available) / 12, 4) AS v FROM fct_region f JOIN dim_region r ON r.Region = f.REGIONID
GROUP BY r.Region, f.REGIONID
