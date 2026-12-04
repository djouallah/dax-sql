-- Average MW and Price seen: AVERAGE of a fixed decimal column is a fixed decimal (4 places)
SELECT time, round(avg(mw), 4) AS v FROM fct_summary GROUP BY time HAVING coalesce(round(avg(price), 4), 0) > 0
