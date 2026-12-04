SELECT DUID, "time", round(avg(price), 4) AS v FROM fct_summary GROUP BY DUID, "time"
