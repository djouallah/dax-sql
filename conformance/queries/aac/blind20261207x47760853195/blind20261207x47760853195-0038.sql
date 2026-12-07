-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 38)
SELECT AGG("Emissions intensity") AS m1
FROM model
WHERE dim_calendar.date IN (DATE '2026-06-27', DATE '2026-08-30', DATE '2026-12-20')
