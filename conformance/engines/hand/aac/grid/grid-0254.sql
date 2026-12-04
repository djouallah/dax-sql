SELECT DUID, round(avg(price), 4) AS v FROM fct_summary
WHERE (coalesce(mw, 0) >= -147.42 AND coalesce(mw, 0) <= 962.144) OR coalesce(price, 0) <> 57.74 GROUP BY DUID
