-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 90)
-- roles: Retail
SELECT Product.Brand, Product.Color, AGG("Margin %") AS m1, MAX(Target.Target) AS a2, GROUPING(Product.Color) AS subtotal
FROM model
GROUP BY Product.Brand, ROLLUP(Product.Color)
