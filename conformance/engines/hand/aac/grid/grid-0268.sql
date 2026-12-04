-- a blank solar_curtailed is 0, in range
SELECT r.Region, round(sum(f.solar_curtailed) / 12, 4) AS v FROM fct_region f JOIN dim_region r ON r.Region = f.REGIONID
WHERE coalesce(f.solar_curtailed, 0) >= 0 AND coalesce(f.solar_curtailed, 0) <= 69.91 GROUP BY r.Region
