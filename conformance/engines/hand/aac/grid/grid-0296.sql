SELECT r.State, f.time, round(sum(f.solar_curtailed)::DOUBLE / 12, 4) AS v FROM fct_region f JOIN dim_region r ON r.Region = f.REGIONID GROUP BY r.State, f.time
