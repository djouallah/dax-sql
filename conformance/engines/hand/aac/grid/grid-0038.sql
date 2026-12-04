SELECT FuelSourceDescriptor, count(*) FROM dim_duid GROUP BY FuelSourceDescriptor HAVING sum(StorageMWh) IS NOT NULL
