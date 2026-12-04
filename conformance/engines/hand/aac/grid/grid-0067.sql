SELECT Storage, count(*) AS v FROM dim_duid GROUP BY Storage ORDER BY Storage NULLS FIRST
