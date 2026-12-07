-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 11)
SELECT dim_region.State, dim_duid.FuelSourceDescriptor, MIN(fct_interconnector.mw) AS a1, AGG("Wind and solar curtailment rate") AS m2
FROM model
GROUP BY ALL
