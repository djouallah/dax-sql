-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 61)
SELECT dim_region.Region, dim_calendar.date, dim_duid.FuelSourceDescriptor, AGG("Demand MWh") AS m1
FROM model
WHERE dim_time.hour <> 2 AND dim_region.State = 'Western Australia'
GROUP BY ALL
