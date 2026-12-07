-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 13)
SELECT dim_region.State, AGG("Capacity MW") AS m1, MIN(fct_summary.price) AS a2
FROM model
WHERE dim_duid.TechnologyType NOT IN ('Photovoltaic Flat panel')
GROUP BY ALL
