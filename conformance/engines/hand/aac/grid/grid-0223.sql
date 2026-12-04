-- AVERAGE of a decimal: 4 places
SELECT "time", round(avg(price), 4) AS a, count(DISTINCT "date") AS b FROM fct_summary GROUP BY "time"
