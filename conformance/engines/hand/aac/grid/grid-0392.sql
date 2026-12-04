-- per region: solar available MWh, where wind available MWh is not blank
SELECT REGIONID, round(sum(solar_available) / 12, 4) AS v FROM fct_region GROUP BY REGIONID
HAVING sum(wind_available) IS NOT NULL
