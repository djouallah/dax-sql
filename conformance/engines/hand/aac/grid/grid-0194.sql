-- fixed decimal results: 4 places
SELECT round(sum(wind_curtailed)::DOUBLE / 12, 4) AS v FROM fct_region
