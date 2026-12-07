-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 88)
SELECT AGG("Average price") AS m1, AGG("Wind and solar available MWh") AS m2
FROM model
