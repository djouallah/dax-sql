-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 94)
SELECT dim_duid.TechnologyType, dim_calendar.date, AGG("Lowest price") AS m1
FROM model
WHERE dim_region.State NOT IN ('New South Wales')
GROUP BY ALL
