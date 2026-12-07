-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 81)
-- roles: RedOnly
SELECT CityTarget.City, Product.Name, AGG(Quantity) AS m1, GROUPING(Product.Name) AS subtotal
FROM model
GROUP BY CityTarget.City, ROLLUP(Product.Name)
