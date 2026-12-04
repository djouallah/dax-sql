-- [Price seen] > 0 per DUID (blank > 0 is false)
SELECT DUID, count(DISTINCT "date") AS v FROM fct_summary GROUP BY DUID HAVING round(avg(price), 4) > 0
