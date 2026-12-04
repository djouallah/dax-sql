SELECT FuelSourceDescriptor, sum(StorageMWh) AS v FROM dim_duid GROUP BY FuelSourceDescriptor
