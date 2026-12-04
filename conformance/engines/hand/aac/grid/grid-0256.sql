-- dates whose [Price seen] is above 0
SELECT date, round(avg(mw), 4) AS v FROM fct_summary GROUP BY date HAVING coalesce(avg(price), 0) > 0
