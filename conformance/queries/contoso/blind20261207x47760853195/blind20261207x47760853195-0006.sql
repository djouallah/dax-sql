-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 6)
SELECT Product.Name, Customer.City, AGG(Returned) AS m1, GROUPING(Customer.City) AS subtotal
FROM model
WHERE Product.Name NOT IN ('Jersey')
GROUP BY ROLLUP(Product.Name, Customer.City)
