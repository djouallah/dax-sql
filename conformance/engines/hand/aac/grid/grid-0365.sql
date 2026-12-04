SELECT time, round(sum(wind_curtailed) / 12, 4) AS v FROM fct_region GROUP BY time HAVING sum(wind_available) IS NOT NULL
