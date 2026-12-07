-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 95)
SELECT dim_interconnector.from_region, dim_region.State, dim_duid.Region, AGG("Negative price share") AS m1, AGG("Demand MWh") AS m2, AGG("Flow MW") AS m3
FROM model
WHERE (dim_month.month = DATE '2026-07-01' OR dim_interconnector.from_region NOT IN ('TAS1')) AND dim_interconnector.from_region <> 'TAS1'
GROUP BY ALL
