-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 7)
SELECT AGG("Renewable share change") AS m1, AGG("Average generation MW change") AS m2, AGG(Units) AS m3
FROM model
WHERE dim_region.Region <> 'TAS1'
