-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 80)
SELECT dim_duid.TechnologyType, dim_region.State, dim_region.Region, AGG("Regional wind curtailed MWh") AS m1, AGG("Lowest daily price") AS m2
FROM model
WHERE dim_region.State IS NULL AND dim_month.month NOT IN (DATE '2026-07-01')
GROUP BY ALL
HAVING m1 <> 0
