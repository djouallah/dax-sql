-- per cutoff and the total (cutoff blank), the total last
SELECT cutoff, round(avg(mw), 4) AS v FROM fct_summary GROUP BY ROLLUP (cutoff)
ORDER BY grouping(cutoff), cutoff
