-- per DUID and the total (DUID blank), the total last
SELECT DUID, count(DISTINCT "date") AS v FROM fct_summary GROUP BY ROLLUP (DUID)
ORDER BY grouping(DUID), DUID
