-- a decimal sum divided by 12 stays a decimal: 4 places
SELECT date, round(sum(solar_curtailed) / 12, 4) AS a, round(sum(wind_available) / 12, 4) AS b FROM fct_region GROUP BY date
