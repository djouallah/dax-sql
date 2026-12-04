-- a blank solar_curtailed is 0 in the comparison
SELECT date, min(price) AS v FROM fct_region
WHERE date = DATE '2026-08-05' OR coalesce(solar_curtailed, 0) < 23.48 GROUP BY date
