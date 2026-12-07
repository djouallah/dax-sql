-- note: a random report query (conformance/tools/fuzz-sql.mjs aac 100 516212961 blind20261207x47760853195, number 27)
SELECT dim_region.Region, AGG("Average price") AS m1, AGG("Demand MWh") AS m2
FROM model
WHERE dim_month.month NOT IN (DATE '2026-07-01')
GROUP BY ALL
