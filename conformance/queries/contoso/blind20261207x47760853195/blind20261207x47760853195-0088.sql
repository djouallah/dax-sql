-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 88)
SELECT Date.Quarter, Category.Category, Date.Month, AGG("Sales Amount") AS m1, AGG("Sales by Ship Date") AS m2, GROUPING(Date.Month) AS subtotal
FROM model
WHERE Category.Category NOT IN ('Accessories') AND Category.Category = 'Accessories'
GROUP BY Date.Quarter, Category.Category, ROLLUP(Date.Month)
