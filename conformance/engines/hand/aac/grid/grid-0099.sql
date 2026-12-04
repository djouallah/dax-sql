SELECT Classification, count(*) * 2 AS a, count(*) + 1 AS b, count(*) AS c FROM dim_duid GROUP BY Classification
