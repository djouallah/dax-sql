-- Average MW and Price seen: AVERAGE of a fixed decimal column is a fixed decimal (4 places)
SELECT date, round(avg(mw), 4) AS v FROM fct_summary GROUP BY ROLLUP (date) ORDER BY grouping(date), date
