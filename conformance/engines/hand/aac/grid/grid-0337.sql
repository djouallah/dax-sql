SELECT date, round(sum(wind_available) / 12, 4) AS v FROM fct_region GROUP BY date HAVING round(sum(wind_available) / 12, 4) > 0
