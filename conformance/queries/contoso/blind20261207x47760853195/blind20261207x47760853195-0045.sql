-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 45)
SELECT CityTarget.City, Product.Color, Customer.Customer, AGG("Target Total") AS m1, AGG(Customers) AS m2
FROM model
WHERE Category.Category IN ('Bikes', 'Clothing', 'Accessories')
GROUP BY ALL
