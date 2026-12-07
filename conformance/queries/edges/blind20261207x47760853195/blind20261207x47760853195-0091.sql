-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 91)
SELECT StoreProfile.Manager, Product.Color, Store.Store, COUNT(DISTINCT Sales.Discount) AS a1
FROM model
WHERE Store.Store = 'Tōkyō Ginza'
GROUP BY ALL
