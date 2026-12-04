-- DISTINCTCOUNT counts a blank date as a value
SELECT date, round(sum(mw) / count(mw), 4) AS a, count(DISTINCT date) + CASE WHEN count(*) > count(date) THEN 1 ELSE 0 END AS b
FROM fct_summary GROUP BY date
