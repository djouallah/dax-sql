SELECT FuelSourceDescriptor, count(*) AS v FROM dim_duid GROUP BY FuelSourceDescriptor
ORDER BY v DESC, lower(FuelSourceDescriptor) NULLS FIRST
