SELECT time, round(sum(wind_available) / 12, 4) AS v FROM fct_region GROUP BY time ORDER BY v DESC NULLS LAST, time NULLS FIRST
