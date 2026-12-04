SELECT date, round(sum(solar_available) / 12, 4) AS a, round(sum(solar_curtailed) / 12, 4) AS b FROM fct_region GROUP BY date
