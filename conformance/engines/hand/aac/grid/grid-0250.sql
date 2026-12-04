SELECT DUID, round(avg(mw), 4) AS a, round(avg(mw), 4) AS b FROM fct_summary GROUP BY DUID
