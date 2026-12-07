-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 26)
SELECT dim_region.State, dim_interconnector.from_region, dim_duid.Region, AGG("Demand with rooftop MWh") AS m1
FROM model
WHERE dim_duid.TechnologyType = 'Steam Sub-Critical'
GROUP BY ALL
ORDER BY m1 DESC, dim_region.State, dim_interconnector.from_region, dim_duid.Region
