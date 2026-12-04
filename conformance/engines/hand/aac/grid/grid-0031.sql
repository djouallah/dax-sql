-- Per fuel: Storage MWh (SUM of StorageMWh) and Registered units (COUNTROWS). dim_duid's blank row
-- has no rows of its own, so it adds no group.
SELECT FuelSourceDescriptor, sum(StorageMWh), count(*) FROM dim_duid GROUP BY FuelSourceDescriptor
