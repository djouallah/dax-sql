-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 14)
SELECT Customer.Customer, AGG(Orders) AS m1, AGG("Sales YTD") AS m2, GROUPING(Customer.Customer) AS subtotal
FROM model
WHERE Customer.Customer = 'Erin'
GROUP BY ROLLUP(Customer.Customer)
