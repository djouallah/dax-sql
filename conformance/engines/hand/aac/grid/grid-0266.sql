-- regions with fct_region rows
SELECT r.Region, round(sum(f.wind_curtailed) / 12, 4) AS v FROM fct_region f JOIN dim_region r ON r.Region = f.REGIONID GROUP BY r.Region
