SELECT Storage, count(*) AS v FROM dim_duid WHERE Renewable IN (TRUE, FALSE) GROUP BY Storage
