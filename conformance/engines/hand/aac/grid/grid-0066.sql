SELECT Storage, sum(RegCapMW) AS v FROM dim_duid GROUP BY Storage HAVING sum(RegCapMW) IS NOT NULL
