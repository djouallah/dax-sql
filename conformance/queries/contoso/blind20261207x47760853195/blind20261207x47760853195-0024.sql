-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 24)
SELECT Customer.City, Product.Color, Customer.Customer, AGG("Sales PY") AS m1
FROM model
GROUP BY ROLLUP(Customer.City, Product.Color, Customer.Customer)
