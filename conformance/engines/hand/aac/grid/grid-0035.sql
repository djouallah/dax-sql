-- A blank Storage equals FALSE in DAX.
SELECT FuelSourceDescriptor, count(*) FROM dim_duid
WHERE coalesce(Storage, false) <> false OR Plant IS NOT NULL GROUP BY FuelSourceDescriptor
