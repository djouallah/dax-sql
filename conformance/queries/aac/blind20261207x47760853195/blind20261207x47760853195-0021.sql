-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 21)
SELECT AGG("Charging MWh") AS m1, AGG("Curtailed MWh") AS m2, AGG("Generation MWh") AS m3
FROM model
WHERE dim_duid.FuelSourceDescriptor IS NULL
