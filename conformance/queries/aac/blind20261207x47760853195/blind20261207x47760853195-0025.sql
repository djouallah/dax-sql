-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 25)
SELECT dim_region.Region, dim_duid.FuelSourceDescriptor, dim_time.hour, AGG(Hours) AS m1
FROM model
GROUP BY ROLLUP(dim_region.Region, dim_duid.FuelSourceDescriptor, dim_time.hour)
