SELECT date, DUID, round(avg(price), 4) AS v FROM fct_summary GROUP BY date, DUID
