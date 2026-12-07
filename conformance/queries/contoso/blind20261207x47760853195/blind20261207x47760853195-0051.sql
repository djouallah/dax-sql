-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 51)
SELECT Date.Month, Date.Year, CityTarget.City, AGG(Orders) AS m1, AGG("Line Value") AS m2, SUM(Sales.Amount) AS a3
FROM model
GROUP BY ALL
