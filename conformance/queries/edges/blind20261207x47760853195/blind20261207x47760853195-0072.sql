-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 72)
-- roles: Europe
SELECT AGG("Sales YoY %") AS m1, AGG("Shipped Amount") AS m2
FROM model
