-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 86)
SELECT AGG("Average MWh a day") AS m1, AGG(Units) AS m2
FROM model
WHERE dim_duid.Renewable IS NULL
