-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 76)
SELECT StoreProfile.Manager, AGG("Total Quantity") AS m1, AGG("Total Cost") AS m2
FROM model
WHERE Store.Store = 'San Francisco' AND Product.Color IS NULL
GROUP BY ROLLUP(StoreProfile.Manager)
HAVING m1 > 0
