-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 67)
SELECT dim_region.State, dim_duid.Region, AVG(fct_region.price) AS a1, AGG("Charging MWh") AS m2, AGG("Generation share") AS m3
FROM model
WHERE (dim_month.month = DATE '2026-06-01' OR dim_interconnector.from_region IN ('NSW1', 'TAS1')) AND dim_duid.FuelSourceDescriptor = 'Hydro'
GROUP BY ALL
