-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 14)
SELECT dim_duid.Region, dim_interconnector.from_region, dim_duid.FuelSourceDescriptor, AGG("Charging MW") AS m1, AGG("Demand with rooftop MWh") AS m2
FROM model
WHERE dim_region.State NOT IN ('South Australia')
GROUP BY ALL
ORDER BY m1 DESC, dim_duid.Region, dim_interconnector.from_region, dim_duid.FuelSourceDescriptor
