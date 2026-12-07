-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 31)
SELECT dim_calendar.date, dim_time.hour, AGG("Emissions t") AS m1, SUM(fct_region.demand) AS a2, AGG("Capture price") AS m3
FROM model
GROUP BY ALL
