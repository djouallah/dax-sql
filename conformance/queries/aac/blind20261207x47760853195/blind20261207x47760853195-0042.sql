-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 42)
SELECT dim_region.State, AGG("Demand with rooftop MW") AS m1, AGG("Regional wind curtailed MWh") AS m2, AGG("Lowest price") AS m3
FROM model
WHERE dim_duid.Renewable IN (TRUE, FALSE) AND dim_duid.TechnologyType = 'Battery Storage'
GROUP BY ALL
HAVING m1 >= 0
