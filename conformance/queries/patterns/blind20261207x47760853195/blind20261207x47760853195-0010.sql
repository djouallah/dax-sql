-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 10)
SELECT Customer.Country, AGG("Order Lines") AS m1, AGG("Customers New Sales") AS m2
FROM model
WHERE Category.Category NOT IN ('Bikes')
GROUP BY ALL
