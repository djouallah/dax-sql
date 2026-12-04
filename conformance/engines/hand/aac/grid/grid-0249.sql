-- DISTINCTCOUNT(date) per date
SELECT date, count(DISTINCT date) AS v FROM fct_summary GROUP BY date
