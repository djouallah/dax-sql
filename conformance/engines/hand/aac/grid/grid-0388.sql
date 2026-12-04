-- a blank REGIONID is not "QLD1"
SELECT date, round(sum(solar_available) / 12, 4) AS v FROM fct_region
WHERE coalesce(wind_available, 0) = 819.13 AND coalesce(REGIONID, '') <> 'QLD1' GROUP BY date
