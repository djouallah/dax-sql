-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 50)
SELECT dim_time.hour, AGG("Generation share") AS m1
FROM model
WHERE dim_region.Region = 'NSW1' AND dim_calendar.date = DATE '2026-09-15'
GROUP BY ALL
