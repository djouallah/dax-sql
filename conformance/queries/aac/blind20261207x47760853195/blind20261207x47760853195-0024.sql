-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 24)
SELECT dim_time.hour, dim_duid.Renewable, AGG("Average MWh a day") AS m1, AGG("Price at hour") AS m2
FROM model
GROUP BY ROLLUP(dim_time.hour, dim_duid.Renewable)
ORDER BY m2 DESC, dim_time.hour, dim_duid.Renewable
