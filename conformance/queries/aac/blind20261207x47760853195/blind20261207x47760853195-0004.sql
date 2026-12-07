-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 4)
SELECT AGG("Renewable share") AS m1, AGG("Average MW at hour") AS m2
FROM model
