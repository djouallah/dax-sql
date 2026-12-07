-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 49)
SELECT Customer.City, AGG(Quantity) AS m1
FROM model
WHERE Customer.Customer = 'Alice' AND Date.Year = 2023
GROUP BY ALL
