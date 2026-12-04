-- DAX ORDER BY: blank first
SELECT Classification, sum(RegCapMW) AS v FROM dim_duid GROUP BY Classification ORDER BY Classification NULLS FIRST
