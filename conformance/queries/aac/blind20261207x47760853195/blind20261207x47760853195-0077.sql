-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 77)
SELECT dim_interconnector.from_region, AGG("Net interchange MW") AS m1
FROM model
GROUP BY ALL
