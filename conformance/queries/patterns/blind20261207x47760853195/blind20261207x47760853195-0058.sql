-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 58)
SELECT Date.Month, Employee.Title, Date.Quarter, COUNT(DISTINCT Sales.Quantity) AS a1, AGG("Sales YoY % DateAdd") AS m2
FROM model
GROUP BY ALL
