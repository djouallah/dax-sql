SELECT date, round(avg(price), 4) AS v FROM fct_summary GROUP BY date ORDER BY date NULLS FIRST
