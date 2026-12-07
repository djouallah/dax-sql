-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 30)
SELECT Region.Region, AGG("Total Cost") AS m1, AGG("Total Weight") AS m2, AGG("Sales YoY %") AS m3
FROM model
GROUP BY ALL
