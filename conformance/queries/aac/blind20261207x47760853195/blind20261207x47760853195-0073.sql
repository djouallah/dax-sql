-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 73)
SELECT dim_month.month, dim_duid.FuelSourceDescriptor, dim_duid.TechnologyType, AGG("Generation MWh") AS m1
FROM model
GROUP BY ALL
