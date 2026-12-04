-- per time: lowest price, where wind curtailed MWh > 0
SELECT "time", min(price) AS v FROM fct_region GROUP BY "time"
HAVING coalesce(round(sum(wind_curtailed) / 12, 4), 0) > 0
