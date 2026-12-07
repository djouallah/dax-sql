-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 91)
SELECT AGG("Average price") AS m1, AGG("Charging price") AS m2, AGG("Emissions t") AS m3
FROM model
WHERE dim_time.hour = 4
