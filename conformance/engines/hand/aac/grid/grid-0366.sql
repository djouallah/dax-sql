SELECT time, round(sum(solar_available) / 12, 4) AS v FROM fct_region GROUP BY time ORDER BY time NULLS FIRST
