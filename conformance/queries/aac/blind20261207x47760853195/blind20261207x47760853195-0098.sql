-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 98)
SELECT dim_interconnector.from_region, dim_month.month, AGG("Demand with rooftop MWh") AS m1, AGG("Renewable share change") AS m2
FROM model
WHERE dim_calendar.date >= DATE '2026-10-03' AND dim_region.Region IS NULL
GROUP BY ALL
