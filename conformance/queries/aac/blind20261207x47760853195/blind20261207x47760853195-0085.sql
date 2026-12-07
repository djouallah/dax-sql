-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 85)
SELECT AGG("Lowest price") AS m1, AGG("Emissions intensity change") AS m2
FROM model
WHERE dim_duid.FuelSourceDescriptor = 'Diesel' AND dim_duid.Renewable NOT IN (FALSE)
