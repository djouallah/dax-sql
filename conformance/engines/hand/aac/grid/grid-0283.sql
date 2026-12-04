SELECT date, round(avg(mw), 4) AS v FROM fct_summary GROUP BY date HAVING coalesce(round(avg(mw), 4), 0) > 0
