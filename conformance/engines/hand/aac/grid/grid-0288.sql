SELECT cutoff, round(avg(price), 4) AS v FROM fct_summary GROUP BY ROLLUP (cutoff) ORDER BY grouping(cutoff), cutoff
