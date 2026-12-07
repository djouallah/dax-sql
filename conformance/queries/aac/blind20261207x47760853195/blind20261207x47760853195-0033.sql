-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 33)
SELECT dim_interconnector.from_region, dim_duid.TechnologyType, dim_region.State, AGG(Hours) AS m1, AGG("Regional wind curtailed MWh") AS m2, AGG("Storage MWh") AS m3
FROM model
WHERE dim_month.month = DATE '2026-06-01'
GROUP BY dim_interconnector.from_region, ROLLUP(dim_duid.TechnologyType, dim_region.State)
HAVING m2 >= 0
