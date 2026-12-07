-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 28)
SELECT Product.Color, AGG("All Sales") AS m1, AGG(Orders) AS m2, AGG("Best Customer Sales") AS m3
FROM model
WHERE (Date.Month = 2 OR Product.Name IN ('Jersey', 'Mountain Bike', 'Road Bike'))
GROUP BY ALL
