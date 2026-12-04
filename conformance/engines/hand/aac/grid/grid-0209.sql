-- Average MW and Price seen: AVERAGE of a fixed decimal column is a fixed decimal (4 places)
SELECT time, round(avg(mw), 4)::DOUBLE / nullif(count(DISTINCT date), 0) AS r FROM fct_summary GROUP BY time
