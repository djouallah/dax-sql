-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 32)
SELECT AGG("Capture price") AS m1, AGG("Curtailment rate") AS m2, AGG("Demand with rooftop MW") AS m3
FROM model
WHERE dim_calendar.date NOT IN (DATE '2026-09-12')
