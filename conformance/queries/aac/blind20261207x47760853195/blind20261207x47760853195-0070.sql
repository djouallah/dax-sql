-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 70)
SELECT AGG("Average MWh a day") AS m1, AGG("Wind and solar curtailment rate") AS m2
FROM model
