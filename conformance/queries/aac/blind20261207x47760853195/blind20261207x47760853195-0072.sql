-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 72)
SELECT dim_calendar.date, dim_month.month, dim_duid.Renewable, AGG("Emissions t") AS m1, AGG("Month days") AS m2, AGG("Emissions intensity change") AS m3
FROM model
WHERE dim_duid.TechnologyType = 'Wind - Onshore'
GROUP BY ALL
