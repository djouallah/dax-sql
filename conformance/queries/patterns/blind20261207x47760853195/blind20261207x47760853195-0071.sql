-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 71)
SELECT Customer.Country, Date.Month, Product.Color, AGG("Sales Ordered and Delivered in Period") AS m1
FROM model
GROUP BY ALL
HAVING m1 <> 0
