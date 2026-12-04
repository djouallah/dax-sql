-- Average MW and Price seen: AVERAGE of a fixed decimal column is a fixed decimal (4 places)
SELECT round(avg(price), 4) AS v FROM fct_summary WHERE coalesce(price, 0) <> 98.77
