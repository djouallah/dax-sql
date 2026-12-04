SELECT date, round(avg(mw), 4) AS v FROM fct_summary GROUP BY date ORDER BY date
