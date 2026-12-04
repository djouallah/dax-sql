SELECT DUID, count(DISTINCT "date") AS v FROM fct_summary GROUP BY DUID
