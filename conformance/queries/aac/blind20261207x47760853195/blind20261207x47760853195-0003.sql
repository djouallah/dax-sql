-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 3)
SELECT dim_duid.Region, AGG("Flow utilisation") AS m1, AGG("Average price change") AS m2
FROM model
WHERE dim_calendar.date >= DATE '2026-08-30'
GROUP BY ALL
