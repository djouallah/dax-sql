-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 50)
SELECT AGG("Sales Amount") AS m1, AGG("Product Count") AS m2, AGG(Returned) AS m3
FROM model
WHERE Category.Category <> 'Clothing'
