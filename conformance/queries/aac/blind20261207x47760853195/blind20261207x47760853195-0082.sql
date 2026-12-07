-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 82)
SELECT AGG("Demand MW") AS m1, AGG("Average MW") AS m2, AGG("Regional solar available MWh") AS m3
FROM model
