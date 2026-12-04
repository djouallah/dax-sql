SELECT date, min(price) AS v FROM fct_region GROUP BY date HAVING sum(solar_available) IS NOT NULL
