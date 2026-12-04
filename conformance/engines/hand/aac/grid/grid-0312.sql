-- ORDER BY date: blank first; no limit in the DAX
SELECT date, round(sum(wind_curtailed) / 12, 4) AS v FROM fct_region GROUP BY date ORDER BY date NULLS FIRST
