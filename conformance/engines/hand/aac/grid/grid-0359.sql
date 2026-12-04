SELECT interconnector, time, round(avg(mw), 4) AS v FROM fct_interconnector GROUP BY interconnector, time
