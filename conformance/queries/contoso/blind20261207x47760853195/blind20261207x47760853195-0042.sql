-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 42)
-- roles: Paris
SELECT Date.Month, Category.Category, Customer.City, COUNT(DISTINCT Sales.Qty) AS a1, AGG("All Sales") AS m2, AGG("Line Value") AS m3
FROM model
GROUP BY ALL
