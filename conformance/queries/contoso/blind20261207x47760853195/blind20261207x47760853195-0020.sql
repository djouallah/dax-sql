-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 20)
SELECT Date.Year, Customer.City, Date.Month, AVG(Sales.Qty) AS a1, AGG("Product Count") AS m2, SUM(Sales.Amount) AS a3
FROM model
GROUP BY ALL
