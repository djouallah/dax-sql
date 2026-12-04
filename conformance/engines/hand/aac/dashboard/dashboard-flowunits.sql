-- The distinct DUID, fuel, storage flag, latitude and longitude of dim_duid's own rows (the DUID
-- filter keeps out the blank row).
SELECT DISTINCT DUID, FuelSourceDescriptor, Storage, latitude, longitude
FROM dim_duid
WHERE DUID IS NOT NULL AND DUID <> ''
