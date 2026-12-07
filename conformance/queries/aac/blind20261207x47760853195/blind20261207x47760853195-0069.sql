-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 69)
SELECT AVG(fct_region.demand) AS a1, AGG("Registered units") AS m2, AGG("Flow utilisation") AS m3
FROM model
WHERE dim_duid.TechnologyType <> 'Photovoltaic Tracking Flat panel'
