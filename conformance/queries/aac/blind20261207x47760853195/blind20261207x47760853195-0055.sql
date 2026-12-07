-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 55)
SELECT dim_duid.FuelSourceDescriptor, dim_interconnector.from_region, dim_region.State, AVG(fct_summary.price) AS a1
FROM model
WHERE (dim_calendar.date = DATE '2026-11-01' OR dim_duid.Region NOT IN ('SA1')) AND dim_interconnector.from_region = 'VIC1'
GROUP BY ALL
ORDER BY a1 DESC, dim_duid.FuelSourceDescriptor, dim_interconnector.from_region, dim_region.State
