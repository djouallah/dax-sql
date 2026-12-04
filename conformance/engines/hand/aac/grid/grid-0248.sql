-- decimal / integer stays a fixed decimal: 4 places
SELECT round(sum(solar_curtailed) / 12, 4) AS v FROM fct_region
