-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 49)
SELECT dim_duid.Renewable, AGG("Registered MW") AS m1, AGG("Generation MW") AS m2
FROM model
WHERE dim_duid.TechnologyType NOT IN ('Battery Storage') AND dim_interconnector.from_region = 'TAS1'
GROUP BY ROLLUP(dim_duid.Renewable)
ORDER BY m1 DESC, dim_duid.Renewable
