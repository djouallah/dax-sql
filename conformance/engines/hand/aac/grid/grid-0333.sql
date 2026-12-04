SELECT date, round(sum(solar_curtailed) / 12, 4) AS v FROM fct_region WHERE wind_curtailed >= 5.83 GROUP BY date
