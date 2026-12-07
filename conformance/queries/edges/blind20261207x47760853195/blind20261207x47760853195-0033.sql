-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 33)
-- roles: Europe
SELECT Product.Brand, AGG("Target Amount") AS m1, AGG("Shipped Amount") AS m2, AGG("Sales YoY %") AS m3
FROM model
GROUP BY ALL
