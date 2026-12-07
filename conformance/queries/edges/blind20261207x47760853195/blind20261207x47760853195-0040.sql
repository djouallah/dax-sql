-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 40)
SELECT Product.Color, Product.Product, AGG(Margin) AS m1, GROUPING(Product.Product) AS subtotal
FROM model
GROUP BY Product.Color, ROLLUP(Product.Product)
ORDER BY m1 DESC, Product.Color, Product.Product FETCH FIRST 1 ROWS WITH TIES
