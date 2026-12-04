SELECT FuelSourceDescriptor, count(*) FROM dim_duid WHERE Classification IS NOT NULL GROUP BY FuelSourceDescriptor
