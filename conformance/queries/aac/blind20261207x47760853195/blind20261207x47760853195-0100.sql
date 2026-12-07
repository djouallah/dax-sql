-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 100)
SELECT dim_duid.TechnologyType, dim_duid.Renewable, dim_interconnector.from_region, COUNT(DISTINCT fct_interconnector.mw) AS a1, AGG("Capacity MW") AS m2, SUM(fct_region.price) AS a3
FROM model
GROUP BY ALL
ORDER BY a3 DESC, dim_duid.TechnologyType, dim_duid.Renewable, dim_interconnector.from_region
