SELECT Classification, Region, sum(StorageMWh) AS v FROM dim_duid GROUP BY Classification, Region
