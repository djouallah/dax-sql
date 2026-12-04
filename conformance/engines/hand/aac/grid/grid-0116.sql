SELECT DUID, Plant, sum(StorageMWh) AS v FROM dim_duid GROUP BY DUID, Plant
