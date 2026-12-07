-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 58)
SELECT dim_duid.TechnologyType, dim_duid.Region, dim_interconnector.from_region, AGG("Generation MWh") AS m1
FROM model
WHERE (dim_calendar.date = DATE '2026-10-25' OR dim_duid.Renewable NOT IN (FALSE)) AND dim_duid.Region = 'VIC1'
GROUP BY ALL
