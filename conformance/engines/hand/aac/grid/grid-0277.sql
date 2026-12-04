SELECT date, count(DISTINCT date) AS a, round(avg(price), 4) AS b FROM fct_summary GROUP BY date
