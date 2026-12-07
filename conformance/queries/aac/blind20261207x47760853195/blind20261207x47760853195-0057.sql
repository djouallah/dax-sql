-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 57)
SELECT dim_calendar.date, AGG("Demand MW") AS m1, AGG("No flow") AS m2, AGG("Emissions intensity") AS m3
FROM model
GROUP BY ALL
