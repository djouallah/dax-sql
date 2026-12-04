SELECT FuelSourceDescriptor, count(*) FROM dim_duid WHERE TechnologyType IS NOT NULL GROUP BY FuelSourceDescriptor
