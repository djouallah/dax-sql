-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 28)
SELECT AGG("Demand with rooftop MWh") AS m1, SUM(fct_region.demand) AS a2, AGG("Average generation MW") AS m3
FROM model
WHERE dim_calendar.date <> DATE '2026-11-03'
