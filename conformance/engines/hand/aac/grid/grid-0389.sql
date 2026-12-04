-- a blank solar_available compares as 0
SELECT date, round(sum(wind_available) / 12, 4) AS v FROM fct_region
WHERE coalesce(solar_available, 0) BETWEEN 0 AND 3247.87 OR solar_curtailed IS NOT NULL GROUP BY date
