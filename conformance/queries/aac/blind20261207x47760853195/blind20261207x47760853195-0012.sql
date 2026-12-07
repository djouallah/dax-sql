-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 12)
SELECT AGG("Price seen") AS m1, AGG("Demand with rooftop MWh") AS m2
FROM model
WHERE (dim_region.Region = 'VIC1' OR dim_duid.Renewable NOT IN (TRUE)) AND dim_interconnector.from_region = 'VIC1'
