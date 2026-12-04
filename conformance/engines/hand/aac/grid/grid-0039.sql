-- ORDER BY in DAX: blank first, text case-insensitive. (No TOPN: every row.)
SELECT FuelSourceDescriptor, count(*) FROM dim_duid GROUP BY FuelSourceDescriptor
ORDER BY lower(FuelSourceDescriptor) NULLS FIRST
