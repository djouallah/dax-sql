SELECT Storage, sum(RegCapMW) AS v FROM dim_duid GROUP BY Storage HAVING count(*) > 0
