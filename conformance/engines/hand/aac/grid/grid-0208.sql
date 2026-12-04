-- Average MW and Price seen: AVERAGE of a fixed decimal column is a fixed decimal (4 places)
SELECT time, round(avg(price), 4) * 2 AS a, coalesce(round(avg(price), 4), 0) + 1 AS b, coalesce(round(avg(price), 4), 0) AS c FROM fct_summary GROUP BY time
