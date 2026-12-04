SELECT date, round(sum(solar_curtailed) / 12, 4) AS v FROM fct_region WHERE solar_available IN (4873.38, 681.67) GROUP BY date
