-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 96)
SELECT dim_duid.Region, dim_duid.FuelSourceDescriptor, AGG("Curtailment rate") AS m1
FROM model
WHERE (dim_duid.Region = 'TAS1' OR dim_interconnector.from_region IN ('TAS1', 'NSW1'))
GROUP BY ALL
