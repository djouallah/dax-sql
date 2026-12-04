SELECT date, round(sum(solar_available) / 12, 4) AS v FROM fct_region GROUP BY date HAVING min(price) IS NOT NULL
