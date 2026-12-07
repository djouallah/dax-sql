-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 30)
-- roles: Paris
SELECT Date.Year, Customer.Customer, AGG("Red Sales Kept") AS m1, SUM(Sales.Amount) AS a2, AGG("Sales Amount") AS m3
FROM model
GROUP BY ALL
