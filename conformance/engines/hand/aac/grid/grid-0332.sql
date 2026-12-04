SELECT REGIONID, time, round(sum(wind_curtailed) / 12, 4) AS v FROM fct_region GROUP BY REGIONID, time
