-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 81)
SELECT AGG("Charging MW") AS m1, AGG("Curtailed MWh") AS m2, AGG("Renewable share") AS m3
FROM model
