-- blank > 0 is false
SELECT Renewable, sum(RegCapMW) AS v FROM dim_duid GROUP BY Renewable HAVING coalesce(sum(RegCapMW), 0) > 0
