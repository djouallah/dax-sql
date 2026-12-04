SELECT Classification, sum(RegCapMW) AS v FROM dim_duid GROUP BY Classification HAVING sum(RegCapMW) > 0
