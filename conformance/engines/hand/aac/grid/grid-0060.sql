SELECT Storage, TechnologyType, sum(StorageMWh) FROM dim_duid GROUP BY Storage, TechnologyType
