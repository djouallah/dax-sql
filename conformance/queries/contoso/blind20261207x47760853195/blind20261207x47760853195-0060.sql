-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 60)
SELECT AGG("Return Rate") AS m1, AGG(Orders) AS m2
FROM model
WHERE Customer.City = 'Paris' AND Customer.Customer = 'Alice'
