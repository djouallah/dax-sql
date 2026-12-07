-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 35)
SELECT dim_duid.Region, dim_month.month, dim_time.hour, AGG("Wind and solar available MWh") AS m1, AGG("Emissions intensity change") AS m2, AGG("Output MWh hourly") AS m3
FROM model
WHERE (dim_calendar.date = DATE '2026-07-18' OR dim_month.month <> DATE '2026-06-01')
GROUP BY ALL
ORDER BY m3 DESC, dim_duid.Region, dim_month.month, dim_time.hour
