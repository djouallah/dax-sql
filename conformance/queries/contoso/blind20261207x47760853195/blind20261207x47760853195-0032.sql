-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 32)
SELECT AGG("All Sales") AS m1, MAX(Product.Price) AS a2
FROM model
WHERE (Customer.Customer = 'Erin' OR Product.Name NOT IN ('Cap'))
