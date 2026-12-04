-- ORDER BY DUID: blank first
SELECT DUID, round(avg(mw), 4) AS v FROM fct_summary GROUP BY DUID ORDER BY DUID NULLS FIRST
