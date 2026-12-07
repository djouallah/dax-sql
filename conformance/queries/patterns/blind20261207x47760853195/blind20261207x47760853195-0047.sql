-- note: a random report query (conformance/tools/fuzz-sql.mjs patterns 100 516212961 blind20261207x47760853195, number 47)
SELECT Product.Brand, Date.Year, AGG("Visual Category Rank") AS m1, AGG("Sales Month To Date") AS m2, AGG("Budget Amount") AS m3
FROM model
GROUP BY ROLLUP(Product.Brand, Date.Year)
