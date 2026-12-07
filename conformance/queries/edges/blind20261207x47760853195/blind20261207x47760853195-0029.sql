-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 29)
SELECT Target.Brand, StoreProfile.Format, Product.Product, AGG("Sales YoY %") AS m1
FROM model
GROUP BY ALL
