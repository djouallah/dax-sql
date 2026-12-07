-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 39)
SELECT dim_calendar.date, dim_time.hour, AGG("Generation MW") AS m1, AGG("Negative price share") AS m2, AGG("Regional wind curtailed MWh") AS m3
FROM model
GROUP BY ALL
