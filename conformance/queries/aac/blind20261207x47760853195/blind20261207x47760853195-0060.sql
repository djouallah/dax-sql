-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 60)
SELECT AGG("Wind and solar available MWh") AS m1, AGG("Generation MW") AS m2
FROM model
WHERE dim_region.Region = 'TAS1' AND dim_duid.Renewable = FALSE
