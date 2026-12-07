-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 64)
SELECT dim_duid.Renewable, dim_duid.TechnologyType, dim_duid.FuelSourceDescriptor, AGG("Charging price") AS m1, SUM(fct_summary.price) AS a2, AGG("Average generation MW") AS m3
FROM model
GROUP BY ALL
