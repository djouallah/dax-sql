SELECT REGIONID, round(sum(solar_curtailed)::DOUBLE / 12, 4) FROM fct_region
GROUP BY ALL HAVING sum(solar_curtailed) IS NOT NULL
