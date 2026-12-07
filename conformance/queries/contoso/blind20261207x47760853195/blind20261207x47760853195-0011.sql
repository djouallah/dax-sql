-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 11)
SELECT Customer.City, Date.Year, AVG(Returns.ReturnQty) AS a1
FROM model
GROUP BY ALL
