-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 45)
SELECT dim_time.hour, dim_calendar.date, dim_duid.FuelSourceDescriptor, MAX(fct_summary.mw) AS a1
FROM model
GROUP BY ALL
