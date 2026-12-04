-- Average MW and Price seen: AVERAGE of a fixed decimal column is a fixed decimal (4 places)
-- blank compares as 0
SELECT time, round(avg(price), 4) AS v FROM fct_summary
WHERE DUID IS DISTINCT FROM 'QLDLOAD1' AND coalesce(mw, 0) >= -147.42 AND coalesce(mw, 0) <= 614.744 GROUP BY time
