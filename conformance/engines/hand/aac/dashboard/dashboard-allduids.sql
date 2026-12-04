-- Every unit with its region and fuel (dim_duid's blank row dropped by NOT ISBLANK).
SELECT DISTINCT DUID, Region, FuelSourceDescriptor AS fuel
FROM dim_duid
WHERE DUID IS NOT NULL
ORDER BY DUID, Region NULLS FIRST, fuel NULLS FIRST
