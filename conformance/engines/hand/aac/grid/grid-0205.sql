-- Average MW and Price seen: AVERAGE of a fixed decimal column is a fixed decimal (4 places)
SELECT time, round(avg(mw), 4) AS v FROM fct_summary GROUP BY time ORDER BY v DESC NULLS LAST, time
