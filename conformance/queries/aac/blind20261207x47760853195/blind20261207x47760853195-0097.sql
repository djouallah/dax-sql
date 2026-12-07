-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 97)
SELECT dim_month.month, dim_region.Region, dim_calendar.date, AGG("Capacity MW") AS m1, AGG("Generation share") AS m2
FROM model
WHERE (dim_duid.Region = 'VIC1' OR dim_duid.Renewable = TRUE)
GROUP BY ALL
