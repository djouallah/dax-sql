-- The interconnectors' existing combinations of id, from, to and description; the blank row is filtered out.
SELECT DISTINCT interconnector, from_region, to_region, description
FROM dim_interconnector WHERE interconnector IS NOT NULL
