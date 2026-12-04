SELECT FuelSourceDescriptor, DUID, sum(RegCapMW) FROM dim_duid GROUP BY FuelSourceDescriptor, DUID
