-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 23)
SELECT dim_interconnector.from_region, dim_duid.Region, dim_duid.TechnologyType, AGG("Net interchange MW") AS m1, AGG("Charging MW on an average day") AS m2, AGG("Average MW") AS m3, GROUPING(dim_duid.Region) AS subtotal
FROM model
WHERE dim_region.Region NOT IN ('NSW1')
GROUP BY ROLLUP(dim_interconnector.from_region, dim_duid.Region, dim_duid.TechnologyType)
