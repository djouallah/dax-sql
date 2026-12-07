-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 47)
SELECT Product.Brand, StoreProfile.Manager, AGG("Avg Per Customer") AS m1, AGG("Shipped Amount") AS m2, AGG("Big Customers") AS m3
FROM model
GROUP BY ROLLUP(Product.Brand, StoreProfile.Manager)
