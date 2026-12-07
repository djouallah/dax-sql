-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 48)
SELECT Customer.Customer, AGG("Avg Price") AS m1, AGG(Orders) AS m2
FROM model
WHERE Category.Category NOT IN ('Accessories') AND Date.Year = 2023
GROUP BY ROLLUP(Customer.Customer)
ORDER BY m1 DESC, Customer.Customer
