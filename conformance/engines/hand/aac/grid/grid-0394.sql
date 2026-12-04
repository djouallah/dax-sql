SELECT REGIONID, round(sum(solar_curtailed) / 12, 4) AS v FROM fct_region GROUP BY REGIONID
ORDER BY coalesce(round(sum(solar_curtailed) / 12, 4), 0) DESC, REGIONID
