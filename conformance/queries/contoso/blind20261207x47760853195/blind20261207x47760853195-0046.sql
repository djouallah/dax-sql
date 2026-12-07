-- note: a random report query (conformance/tools/fuzz-sql.mjs contoso 100 516212961 blind20261207x47760853195, number 46)
SELECT AGG("Product Count") AS m1, MIN(Sales.Qty) AS a2, AGG(Orders) AS m3
FROM model
WHERE Customer.City IS NULL AND Product.Color IS NULL
