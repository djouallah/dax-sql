-- NOT(Plant = "White Rock Solar Farm"): a blank Plant compares as '' (not equal, kept).
SELECT FuelSourceDescriptor, count(*) FROM dim_duid
WHERE CO2eFactor IS NOT NULL AND coalesce(Plant, '') <> 'White Rock Solar Farm' GROUP BY FuelSourceDescriptor
