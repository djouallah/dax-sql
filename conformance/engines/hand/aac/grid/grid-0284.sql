SELECT date, round(sum(wind_available)::DOUBLE / 12, 4) AS v FROM fct_region GROUP BY date HAVING sum(wind_available) IS NOT NULL
