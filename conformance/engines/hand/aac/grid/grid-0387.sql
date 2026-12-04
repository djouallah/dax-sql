SELECT date, min(price) AS v FROM fct_region WHERE coalesce(net_interchange, 0) BETWEEN -797.78 AND 57.89 GROUP BY date
