-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 10)
SELECT dim_time.hour, dim_duid.TechnologyType, dim_interconnector.from_region, AGG("Demand MW") AS m1, AGG("Capacity MW") AS m2
FROM model
GROUP BY ALL
