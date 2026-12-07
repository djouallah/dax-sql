-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 47)
SELECT AGG(Revenue) AS m1, MIN(fct_summary.mw) AS a2, AGG("Capacity MW") AS m3
FROM model
WHERE dim_region.State IS NULL AND dim_duid.FuelSourceDescriptor IS NULL
