SELECT time, count(DISTINCT date) AS a, count(DISTINCT date) AS b FROM fct_summary GROUP BY time
