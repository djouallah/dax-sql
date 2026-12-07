-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 56)
SELECT Customer.City, AGG("Red Sales") AS m1, AGG(Customers) AS m2
FROM model
WHERE Product.Name NOT IN ('Mountain Bike')
GROUP BY ROLLUP(Customer.City)
