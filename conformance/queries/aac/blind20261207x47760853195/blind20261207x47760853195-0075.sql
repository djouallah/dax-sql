-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 75)
SELECT dim_duid.Region, AGG("Latest update") AS m1
FROM model
WHERE dim_calendar.date <> DATE '2026-12-16'
GROUP BY ROLLUP(dim_duid.Region)
