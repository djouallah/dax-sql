SELECT time, count(DISTINCT date) AS v FROM fct_summary GROUP BY time ORDER BY time
