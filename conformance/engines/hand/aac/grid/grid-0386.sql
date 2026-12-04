SELECT date, interconnector, round(avg(mw), 4) AS v FROM fct_interconnector GROUP BY date, interconnector
