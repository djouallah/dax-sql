-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 92)
SELECT AGG("Generation MWh") AS m1, AGG("No flow") AS m2
FROM model
WHERE dim_interconnector.from_region NOT IN ('TAS1')
