SELECT date, round(sum(solar_curtailed) / 12, 4) AS v FROM fct_region
WHERE NOT (coalesce(wind_curtailed, 0) = 4.33) GROUP BY date
