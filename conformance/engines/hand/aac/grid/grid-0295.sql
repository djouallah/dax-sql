SELECT r.State, round(sum(f.wind_available)::DOUBLE / 12, 4) AS v FROM fct_region f JOIN dim_region r ON r.Region = f.REGIONID
WHERE coalesce(f.price, 0) = 111.6 GROUP BY r.State
