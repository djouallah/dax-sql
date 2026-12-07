-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 22)
SELECT AGG("Curtailed MWh") AS m1, AGG("Available MWh") AS m2
FROM model
