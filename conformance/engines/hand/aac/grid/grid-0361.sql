-- BLANK compares as 0: a blank wind_available is <> 543.75
SELECT date, min(price) AS v FROM fct_region
WHERE coalesce(solar_curtailed, 0) = 68.11 AND coalesce(wind_available, 0) <> 543.75
GROUP BY date
