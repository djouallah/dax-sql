-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 29)
SELECT dim_duid.FuelSourceDescriptor, AGG("Charging price") AS m1, AGG("Capacity MW") AS m2, AGG("Regional solar available MWh") AS m3
FROM model
WHERE (dim_time.hour = 17 OR dim_duid.Region IN ('SA1', 'TAS1', 'WA1'))
GROUP BY ALL
