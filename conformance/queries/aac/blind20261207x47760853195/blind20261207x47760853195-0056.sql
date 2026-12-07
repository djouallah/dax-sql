-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 56)
SELECT dim_time.hour, dim_region.State, dim_duid.Renewable, AGG("Battery spread") AS m1, AGG("Average generation MW") AS m2
FROM model
WHERE dim_calendar.date NOT IN (DATE '2026-11-20')
GROUP BY ALL
ORDER BY m2 DESC, dim_time.hour, dim_region.State, dim_duid.Renewable
