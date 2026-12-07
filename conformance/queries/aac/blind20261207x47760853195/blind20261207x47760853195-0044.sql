-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 44)
SELECT dim_region.Region, AGG("Month days") AS m1
FROM model
WHERE dim_duid.TechnologyType IS NULL
GROUP BY ROLLUP(dim_region.Region)
HAVING m1 <> 0
