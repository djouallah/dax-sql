-- blank MaxCapMW is 0 (< 200 holds)
SELECT Classification, sum(RegCapMW) AS v FROM dim_duid WHERE coalesce(MaxCapMW, 0) < 200 GROUP BY Classification
