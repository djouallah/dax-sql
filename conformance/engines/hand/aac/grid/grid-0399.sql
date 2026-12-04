SELECT "date", min(price) AS v FROM fct_region WHERE wind_curtailed = 2.68 GROUP BY "date"
