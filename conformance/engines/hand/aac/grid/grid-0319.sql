SELECT date, round(sum(price) / count(price), 4) AS v FROM fct_summary GROUP BY date
