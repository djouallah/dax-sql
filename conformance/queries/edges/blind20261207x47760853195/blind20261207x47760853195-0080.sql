-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 80)
SELECT Product.Product, AGG("Big Customers") AS m1, AGG("Sales YoY %") AS m2, AGG("Total Quantity") AS m3
FROM model
GROUP BY ALL
