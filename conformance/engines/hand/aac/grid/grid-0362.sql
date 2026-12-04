-- BLANK compares as 0; decimal SUM / 12 stays decimal: 4 places
SELECT date, round(sum(solar_curtailed) / 12, 4) AS v FROM fct_region
WHERE coalesce(time, 0) <> 1200 OR coalesce(net_interchange, 0) BETWEEN -797.78 AND -189.49
GROUP BY date
