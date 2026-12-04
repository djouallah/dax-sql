-- every date with rows has a DISTINCTCOUNT
SELECT date, round(avg(mw), 4) AS v FROM fct_summary GROUP BY date HAVING count(DISTINCT date) > 0
