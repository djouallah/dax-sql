SELECT round(sum(wind_available) / 12, 4) AS v FROM fct_region WHERE REGIONID IS NOT NULL AND REGIONID <> ''
