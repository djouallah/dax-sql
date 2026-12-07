-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 64)
SELECT CityTarget.City, AGG("Target Total") AS m1, AGG("Sales Amount") AS m2, AVG(Sales.Amount) AS a3
FROM model
GROUP BY ALL
