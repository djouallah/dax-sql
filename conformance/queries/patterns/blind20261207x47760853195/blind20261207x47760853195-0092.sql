-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 92)
SELECT Customer.Country, AGG("Orders In Transit EOP") AS m1, AGG("Sales Ordered and Delivered in Period") AS m2, AVG(Inventory."On Hand") AS a3
FROM model
WHERE Employee.Title = 'Associate'
GROUP BY ALL
