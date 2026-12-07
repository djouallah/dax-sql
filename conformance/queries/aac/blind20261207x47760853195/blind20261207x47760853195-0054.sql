-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 54)
SELECT dim_duid.TechnologyType, dim_month.month, dim_calendar.date, AGG("Emissions intensity") AS m1, AGG("Charging MW") AS m2, AGG("Regional wind available MWh") AS m3
FROM model
WHERE (dim_duid.TechnologyType = 'Photovoltaic Tracking Flat panel' OR (dim_region.State = 'South Australia' OR dim_time.hour = 21)) AND dim_month.month NOT IN (DATE '2026-06-01')
GROUP BY ALL
