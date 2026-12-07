-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 37)
SELECT dim_region.State, dim_interconnector.from_region, dim_duid.Renewable, MAX(fct_summary.price) AS a1, GROUPING(dim_duid.Renewable) AS subtotal
FROM model
GROUP BY dim_region.State, dim_interconnector.from_region, ROLLUP(dim_duid.Renewable)
HAVING a1 >= 0
