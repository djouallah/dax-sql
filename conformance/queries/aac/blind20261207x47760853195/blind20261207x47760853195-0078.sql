-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 78)
SELECT dim_duid.Region, dim_interconnector.from_region, dim_time.hour, AGG("Days with output") AS m1
FROM model
GROUP BY ALL
ORDER BY m1 DESC, dim_duid.Region, dim_interconnector.from_region, dim_time.hour
