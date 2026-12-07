-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 76)
SELECT dim_interconnector.from_region, dim_duid.FuelSourceDescriptor, dim_duid.Region, AGG("Price at hour") AS m1, AGG("Flow MW") AS m2
FROM model
WHERE dim_duid.TechnologyType IS NULL
GROUP BY ALL
