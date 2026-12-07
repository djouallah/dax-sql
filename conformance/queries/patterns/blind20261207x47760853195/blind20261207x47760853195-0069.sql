-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 69)
SELECT Product.Color, AGG("Basket Bike Attach %") AS m1, AGG("Orders Active In Period") AS m2
FROM model
WHERE Product.Brand <> 'Northwind'
GROUP BY ALL
