-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 16)
SELECT dim_duid.Region, AGG("Generation MW on an average day") AS m1
FROM model
GROUP BY ALL
