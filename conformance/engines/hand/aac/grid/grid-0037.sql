SELECT FuelSourceDescriptor, sum(RegCapMW) FROM dim_duid GROUP BY FuelSourceDescriptor HAVING count(*) > 0
