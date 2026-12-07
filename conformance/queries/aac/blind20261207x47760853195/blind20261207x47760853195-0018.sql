-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 18)
SELECT dim_calendar.date, dim_region.Region, AGG("Generation share") AS m1, AGG("Emissions t") AS m2, AGG("Wind and solar curtailment rate") AS m3
FROM model
GROUP BY ALL
ORDER BY m3 DESC, dim_calendar.date, dim_region.Region
