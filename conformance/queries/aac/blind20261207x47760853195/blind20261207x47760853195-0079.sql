-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 79)
SELECT dim_time.hour, AGG("Lowest daily price") AS m1
FROM model
WHERE dim_calendar.date = DATE '2026-07-14' AND dim_calendar.date >= DATE '2026-09-02'
GROUP BY ALL
