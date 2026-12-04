-- The distinct non-blank fuels of dim_duid rows with a non-blank DUID, in order.
SELECT DISTINCT FuelSourceDescriptor AS fuel
FROM dim_duid
WHERE FuelSourceDescriptor IS NOT NULL AND FuelSourceDescriptor <> '' AND DUID IS NOT NULL AND DUID <> ''
ORDER BY lower(fuel), fuel
