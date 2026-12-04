SELECT REGIONID, round(sum(wind_curtailed)::DOUBLE / 12, 4) FROM fct_region
GROUP BY ALL HAVING sum(wind_curtailed) IS NOT NULL
