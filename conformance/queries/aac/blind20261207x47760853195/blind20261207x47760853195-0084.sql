-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 84)
SELECT dim_region.Region, dim_time.hour, AGG("Average price change") AS m1, AGG("Wind and solar curtailed MWh") AS m2
FROM model
GROUP BY ALL
HAVING m1 > 0
