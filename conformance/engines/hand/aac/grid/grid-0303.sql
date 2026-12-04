-- currency / 12 stays currency: 4 places
SELECT date, round(sum(solar_curtailed) / 12, 4) AS v FROM fct_region GROUP BY date
