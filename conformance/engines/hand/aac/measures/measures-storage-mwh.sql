SELECT Region, sum(StorageMWh) FROM dim_duid GROUP BY ALL HAVING sum(StorageMWh) IS NOT NULL
