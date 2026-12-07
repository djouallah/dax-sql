-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 90)
SELECT dim_interconnector.from_region, dim_duid.TechnologyType, dim_month.month, AGG("Capture price") AS m1, AGG("Demand MW") AS m2, GROUPING(dim_month.month) AS subtotal
FROM model
WHERE dim_duid.Renewable NOT IN (FALSE) AND dim_duid.TechnologyType = 'Battery Storage'
GROUP BY dim_interconnector.from_region, dim_duid.TechnologyType, ROLLUP(dim_month.month)
