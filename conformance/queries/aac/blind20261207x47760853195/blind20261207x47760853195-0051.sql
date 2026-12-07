-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 51)
SELECT AGG("Latest update") AS m1, AGG("Generation MWh") AS m2, AGG("Lowest daily price") AS m3
FROM model
WHERE dim_duid.TechnologyType <> 'Steam Sub-Critical'
