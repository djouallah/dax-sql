SELECT DUID, count(DISTINCT date) AS v FROM fct_summary WHERE time < 1900 GROUP BY DUID
