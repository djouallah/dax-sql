-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 11)
SELECT StoreProfile.Manager, Product.Color, AGG("Total Quantity") AS m1, MAX(Sales.Discount) AS a2, AGG("Sales PY") AS m3
FROM model
WHERE Region.Region NOT IN ('Africa')
GROUP BY ALL
