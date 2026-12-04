SELECT date, round(sum(wind_curtailed) / 12, 4) AS a, round(sum(wind_available) / 12, 4) AS b FROM fct_region GROUP BY date
