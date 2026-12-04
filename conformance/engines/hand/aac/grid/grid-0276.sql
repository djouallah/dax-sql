-- Price seen: AVERAGE of a fixed decimal column is a fixed decimal (4 places)
SELECT date, round(avg(price), 4) AS v FROM fct_summary GROUP BY date
