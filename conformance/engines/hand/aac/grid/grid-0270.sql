-- decimal / integer stays a fixed decimal: 4 places
SELECT round(sum(wind_available) / 12, 4) AS v FROM fct_region
