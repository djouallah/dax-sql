-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 54)
SELECT Product.Color, Customer.City, AGG("Red Sales Kept") AS m1, AGG("Sales YTD") AS m2
FROM model
WHERE Category.Category = 'Clothing'
GROUP BY ALL
HAVING m1 >= 0
