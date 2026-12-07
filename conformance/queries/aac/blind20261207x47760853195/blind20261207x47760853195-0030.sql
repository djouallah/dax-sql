-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 30)
SELECT dim_duid.Region, dim_duid.TechnologyType, AGG(Revenue) AS m1, AGG("Charging MW") AS m2
FROM model
WHERE dim_calendar.date NOT IN (DATE '2026-10-03') AND dim_calendar.date >= DATE '2026-12-08'
GROUP BY ALL
HAVING m2 <> 0
