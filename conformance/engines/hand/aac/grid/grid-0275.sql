-- fixed decimal results: 4 places
SELECT round(sum(solar_available)::DOUBLE / 12, 4) AS v FROM fct_region
