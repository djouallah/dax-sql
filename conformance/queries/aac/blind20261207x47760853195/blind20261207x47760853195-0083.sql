-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 83)
SELECT dim_duid.Region, AGG("Emissions intensity change") AS m1, AGG("Average demand MW") AS m2
FROM model
WHERE dim_duid.Region <> 'VIC1'
GROUP BY ALL
