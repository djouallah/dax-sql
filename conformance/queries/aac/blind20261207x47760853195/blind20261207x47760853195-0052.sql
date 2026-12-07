-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 52)
SELECT dim_month.month, dim_calendar.date, dim_region.State, AGG("Generation MW") AS m1, AGG("Available MWh") AS m2, SUM(fct_summary.price) AS a3
FROM model
GROUP BY ALL
