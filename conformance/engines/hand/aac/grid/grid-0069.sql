SELECT Storage, sum(StorageMWh) AS v FROM dim_duid GROUP BY Storage
